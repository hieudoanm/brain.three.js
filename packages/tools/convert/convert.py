#!/usr/bin/env python3
"""Convert yabplot resources into web-ready binary assets + manifest.json.

Reads the resources listed in yabplot/data/registry.txt, downloads them through
yabplot's own loader (pooch verifies sha256 on fetch), inspects the real file
formats, and writes typed-array-friendly binary files plus a manifest.

Re-runnable: already-converted resources are regenerated deterministically and
the manifest records the source registry hash for verification.

Usage:
    uv run python convert.py                     # default set (all categories)
    uv run python convert.py --only cortical aparc bmesh midthickness
    uv run python convert.py --custom-cortical /path/to/atlas_dir
    uv run python convert.py --custom-subcortical /path/to/dir
    uv run python convert.py --custom-tracts /path/to/dir
    uv run python convert.py --out ../../assets
"""

import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import numpy as np
import nibabel as nib

# yabplot + friends (installed via this tool's pyproject)
import yabplot as yab
from yabplot.data import (
    REGISTRY_FILE, _resolve_resource_path, _find_cortical_files,
    _find_subcortical_files, _find_tract_files, get_surface_paths,
    GOODBOY,
)
from yabplot.utils import parse_lut, load_gii, load_gii2pv
from yabplot.mesh import lines_from_streamlines

import pyvista as pv
import matplotlib
import matplotlib.pyplot as plt
from matplotlib import colormaps as mpl_colormaps
import cmocean.cm as cmocean_cm


# ---------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------

def safe_name(name: str) -> str:
    """filesystem-safe file stem; the real name stays in the manifest."""
    return re.sub(r"[^A-Za-z0-9_.-]+", "_", name)


def write_f32(path: Path, arr: np.ndarray):
    np.asarray(arr, dtype="<f4").tofile(path)


def write_u32(path: Path, arr: np.ndarray):
    np.asarray(arr, dtype="<u4").tofile(path)


def write_i32(path: Path, arr: np.ndarray):
    np.asarray(arr, dtype="<i4").tofile(path)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def registry_entries():
    """parse registry.txt -> {key: {'sha256':..., 'url':...}}"""
    out = {}
    for line in REGISTRY_FILE.read_text().splitlines():
        line = line.strip()
        if not line:
            continue
        key, rest = line.split(None, 1)
        sha, url = rest.split(None, 1)
        out[key] = {"sha256": sha.split(":", 1)[1], "url": url}
    return out


def verify_registry_stamp(extract_dir: Path, category: str, name: str):
    """confirm the extracted folder carries the current registry hash stamp."""
    key = f"{category}-{name}.zip"
    reg = registry_entries().get(key)
    stamp = extract_dir / ".registry_hash"
    if reg is None:
        return {"registry_key": key, "hash_verified": False, "note": "not in registry"}
    ok = False
    if stamp.exists():
        stamped = stamp.read_text().strip()
        if stamped.startswith("sha256:"):
            stamped = stamped.split(":", 1)[1]
        ok = stamped == reg["sha256"]
    return {
        "registry_key": key,
        "registry_sha256": reg["sha256"],
        "hash_verified": bool(ok),
    }


# ---------------------------------------------------------------------------
# converters per category
# ---------------------------------------------------------------------------

def convert_surface_gii(gii_path: Path, out_bin: Path, prefix: str) -> dict:
    """.surf.gii -> positions f32 + faces u32. Returns the manifest entry."""
    verts, faces = load_gii(str(gii_path))
    pos_file = f"{prefix}_pos.f32"
    face_file = f"{prefix}_faces.u32"
    write_f32(out_bin / pos_file, verts.astype(np.float32))
    write_u32(out_bin / face_file, faces.astype(np.uint32))
    return {
        "positions": f"bin/{pos_file}",
        "faces": f"bin/{face_file}",
        "nVertices": int(len(verts)),
        "nFaces": int(len(faces)),
    }


def convert_label_gii(gii_path: Path, out_bin: Path, prefix: str) -> dict:
    """label .gii -> int32 per-vertex array. Returns the manifest entry."""
    data = nib.load(str(gii_path)).darrays[0].data.astype(np.int32)
    f = f"{prefix}_labels.i32"
    write_i32(out_bin / f, data)
    return {"data": f"bin/{f}", "nVertices": int(len(data))}


def convert_cortical(name: str, out_bin: Path, manifest: dict, custom_dir: str = None):
    if custom_dir:
        atlas_dir = Path(custom_dir)
        csv_path, lut_path = _find_cortical_files(str(atlas_dir))
        source = "custom"
        hash_info = {"hash_verified": None, "note": "custom atlas folder"}
    else:
        atlas_dir = Path(_resolve_resource_path(name, "cortical"))
        csv_path, lut_path = _find_cortical_files(str(atlas_dir), strict_name=name)
        source = name
        hash_info = verify_registry_stamp(atlas_dir, "cortical", name)

    labels = np.loadtxt(csv_path, dtype=np.int64).astype(np.int32)
    ids, lut_colors, lut_names, max_id = parse_lut(lut_path)

    atlas_key = "custom" if custom_dir else name
    stem = safe_name(f"cortical_{atlas_key}")
    labels_file = f"{stem}_labels.i32"
    lut_file = f"{stem}_lut.json"
    write_i32(out_bin / labels_file, labels)

    lut_payload = {
        "ids": [int(i) for i in ids],
        "names": [str(n) for n in lut_names],   # dense list indexed by label id
        "colors": np.asarray(lut_colors, dtype=np.float64).round(6).tolist(),
        "maxId": int(max_id),
    }
    (out_bin / lut_file).write_text(json.dumps(lut_payload))

    # region order exactly as get_atlas_regions returns it
    regions = [lut_names[int(i)] for i in ids]

    manifest.setdefault("cortical", {})[atlas_key] = {
        "vertexMap": f"bin/{labels_file}",
        "lut": f"bin/{lut_file}",
        "nVertices": int(len(labels)),
        "regions": regions,
        "source": source,
        **hash_info,
    }
    print(f"  cortical/{atlas_key}: {len(regions)} regions, {len(labels)} vertices")


def convert_bmesh(name: str, out_bin: Path, manifest: dict, custom_dir: str = None):
    if custom_dir:
        lh_path, rh_path = _find_bmesh_files(Path(custom_dir))
        source = "custom"
        hash_info = {"hash_verified": None, "note": "custom mesh folder"}
    else:
        lh_path, rh_path = get_surface_paths(name, "bmesh")
        atlas_dir = Path(_resolve_resource_path(name, "bmesh"))
        source = name
        hash_info = verify_registry_stamp(atlas_dir, "bmesh", name)

    key = "custom" if custom_dir else name
    entry = {}
    for hemi, path in (("L", lh_path), ("R", rh_path)):
        prefix = safe_name(f"bmesh_{key}_{hemi}")
        entry[hemi] = convert_surface_gii(Path(path), out_bin, prefix)
    manifest.setdefault("bmeshes", {})[key] = {"L": entry["L"], "R": entry["R"],
                                              "source": source, **hash_info}
    print(f"  bmesh/{key}: L={entry['L']['nVertices']}v R={entry['R']['nVertices']}v")


def _find_bmesh_files(directory: Path):
    """custom dir -> (lh, rh) surf.gii paths (mirrors get_surface_paths walk)."""
    lh = rh = None
    for p in sorted(directory.rglob("*")):
        if p.is_dir() or p.name.startswith("."):
            continue
        n = p.name
        if ".L." in n or "_L_" in n or "hemi-L" in n:
            lh = p
        elif ".R." in n or "_R_" in n or "hemi-R" in n:
            rh = p
    if not lh or not rh:
        raise FileNotFoundError(f"custom bmesh dir missing L/R surfaces: {directory}")
    return lh, rh


def convert_label(name: str, out_bin: Path, manifest: dict):
    lh_path, rh_path = get_surface_paths(name, "label")
    atlas_dir = Path(_resolve_resource_path(name, "label"))
    key = name
    entry = {}
    for hemi, path in (("L", lh_path), ("R", rh_path)):
        prefix = safe_name(f"label_{key}_{hemi}")
        entry[hemi] = convert_label_gii(Path(path), out_bin, prefix)
    manifest.setdefault("labels", {})[key] = {
        "L": entry["L"], "R": entry["R"],
        "source": key, **verify_registry_stamp(atlas_dir, "label", key),
    }
    print(f"  label/{key}: L={entry['L']['nVertices']}v R={entry['R']['nVertices']}v")


def convert_subcortical(name: str, out_bin: Path, manifest: dict, custom_dir: str = None):
    if custom_dir:
        atlas_dir = Path(custom_dir)
        file_map = _find_subcortical_files(str(atlas_dir))
        regions = sorted(file_map)
        hash_info = {"hash_verified": None, "note": "custom atlas folder"}
    else:
        atlas_dir = Path(_resolve_resource_path(name, "subcortical"))
        file_map = _find_subcortical_files(str(atlas_dir))
        regions = None  # order resolved below via LUT/order file
        hash_info = verify_registry_stamp(atlas_dir, "subcortical", name)

    key = "custom" if custom_dir else name
    stem = safe_name(f"subcortical_{key}")
    meshes = {}
    for region, fpath in sorted(file_map.items()):
        fpath = Path(fpath)
        rp = safe_name(f"{stem}__{region}")
        pos_f, face_f = f"{rp}_pos.f32", f"{rp}_faces.u32"
        if fpath.suffix == ".vtk":
            mesh = pv.read(str(fpath))
        elif fpath.suffix == ".gii":
            # mirror plot-time default smoothing for gii sources
            mesh = load_gii2pv(str(fpath), smooth_i=15, smooth_f=0.6)
        else:
            continue
        v, f = mesh.points, mesh.faces.reshape(-1, 4)[:, 1:] if mesh.n_faces else (mesh.points, np.zeros((0, 3), int))
        write_f32(out_bin / pos_f, v.astype(np.float32))
        write_u32(out_bin / face_f, f.astype(np.uint32))
        meshes[region] = {"positions": f"bin/{pos_f}", "faces": f"bin/{face_f}",
                          "nVertices": int(len(v)), "nFaces": int(len(f))}

    if regions is None:
        # replicate _get_ordered_names: LUT/order txt first, alphabetical fallback
        from yabplot.data import _get_ordered_names
        regions = _get_ordered_names(str(atlas_dir), file_map)

    manifest.setdefault("subcortical", {})[key] = {
        "meshes": meshes, "regions": regions, "source": key if not custom_dir else "custom",
        **hash_info,
    }
    print(f"  subcortical/{key}: {len(meshes)} meshes")


# Tract atlases too large for the npm package (>100 MB of bins). Their files
# are written to a sibling `assets-extra/` directory (gitignored, not packed)
# and manifest paths point there via `../assets-extra/`.
HEAVY_TRACTS = {
    "hcp1065_medium", "hcp1065_small", "hcp1065_tiny",
    "xtract_large", "xtract_medium", "xtract_small",
}


def convert_tracts(name: str, out_bin: Path, manifest: dict, custom_dir: str = None):
    heavy = name in HEAVY_TRACTS
    # for heavy atlases, bins go to <out>/../assets-extra/bin and manifest
    # paths are relative to <out> via `../assets-extra/`
    tract_bin = (out_bin.parent.parent / "assets-extra" / "bin") if heavy else out_bin
    if heavy:
        tract_bin.mkdir(parents=True, exist_ok=True)
    path_prefix = "../assets-extra/" if heavy else ""

    if custom_dir:
        atlas_dir = Path(custom_dir)
        file_map = _find_tract_files(str(atlas_dir))
        regions = sorted(file_map)
        hash_info = {"hash_verified": None, "note": "custom atlas folder"}
    else:
        atlas_dir = Path(_resolve_resource_path(name, "tracts"))
        file_map = _find_tract_files(str(atlas_dir))
        regions = None
        hash_info = verify_registry_stamp(atlas_dir, "tracts", name)

    key = "custom" if custom_dir else name
    stem = safe_name(f"tracts_{key}")
    tracts = {}
    for tract, fpath in sorted(file_map.items()):
        fpath = Path(fpath)
        rp = safe_name(f"{stem}__{tract}")
        pts_f, off_f, tan_f = f"{rp}_points.f32", f"{rp}_offsets.u32", f"{rp}_tangents.f32"

        if fpath.suffix == ".trk":
            tractogram = nib.streamlines.load(str(fpath))
            streamlines = tractogram.streamlines
        elif fpath.suffix == ".tck":
            streamlines = nib.streamlines.load(str(fpath)).streamlines
        else:
            continue

        points, lines, tangents = lines_from_streamlines(streamlines)
        if len(points) == 0:
            continue
        # offsets (prefix sums) straight from the streamlines
        counts = [len(s) for s in streamlines]
        offsets = np.concatenate([[0], np.cumsum(counts)]).astype(np.uint32)

        write_f32(tract_bin / pts_f, points.astype(np.float32))
        write_u32(tract_bin / off_f, offsets)
        write_f32(tract_bin / tan_f, tangents.astype(np.float32))
        tracts[tract] = {"points": f"{path_prefix}bin/{pts_f}",
                         "offsets": f"{path_prefix}bin/{off_f}",
                         "tangents": f"{path_prefix}bin/{tan_f}",
                         "nStreamlines": int(len(counts)), "nPoints": int(len(points))}

    if regions is None:
        from yabplot.data import _get_ordered_names
        regions = _get_ordered_names(str(atlas_dir), file_map)

    manifest.setdefault("tracts", {})[key] = {
        "tracts": tracts, "regions": regions, "source": key if not custom_dir else "custom",
        "bundled": not heavy,
        **hash_info,
    }
    print(f"  tracts/{key}: {len(tracts)} bundles")


# ---------------------------------------------------------------------------
# colormaps
# ---------------------------------------------------------------------------

def export_colormaps(out_bin: Path, manifest: dict):
    """256-entry RGBA float32 tables for every matplotlib + cmocean colormap."""
    cmap_dir = out_bin / "colormaps"
    cmap_dir.mkdir(parents=True, exist_ok=True)
    table = {}
    t = np.linspace(0.0, 1.0, 256)

    def emit(name, cmap_obj, source):
        fn = safe_name(f"{source}__{name}") + ".f32"
        rgba = np.asarray(cmap_obj(t), dtype=np.float32)  # (256,4)
        write_f32(cmap_dir / fn, rgba.reshape(-1))
        table[name] = {"source": source, "file": f"bin/colormaps/{fn}"}

    for name in sorted(mpl_colormaps):
        try:
            emit(name, mpl_colormaps[name], "matplotlib")
        except Exception as e:
            print(f"  [warn] matplotlib cmap '{name}' skipped: {e}")
    for name in sorted(dir(cmocean_cm)):
        obj = getattr(cmocean_cm, name)
        if name.startswith("_") or not isinstance(obj, matplotlib.colors.Colormap):
            continue
        if name in table:
            table[f"cmocean.{name}"] = table[name] | {"source": "cmocean",
                "file": table[name]["file"].replace("matplotlib__", "cmocean__")}
            # emit the real cmocean table under its own file too
            fn = safe_name(f"cmocean__{name}") + ".f32"
            rgba = np.asarray(obj(t), dtype=np.float32)
            write_f32(cmap_dir / fn, rgba.reshape(-1))
            table[f"cmocean.{name}"]["file"] = f"bin/colormaps/{fn}"
            continue
        emit(name, obj, "cmocean")

    manifest["colormaps"] = {"count": len(table), "table": table}
    print(f"  colormaps: {len(table)} exported")


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--out",
        default=str(Path(__file__).resolve().parents[2] / "lib" / "assets"),
    )
    ap.add_argument("--only", nargs="*", default=None,
                    help="subset of: cortical bmesh label subcortical tracts colormaps")
    ap.add_argument("--custom-cortical", default=None)
    ap.add_argument("--custom-subcortical", default=None)
    ap.add_argument("--custom-tracts", default=None)
    ap.add_argument("--cortical", nargs="*", default=None)
    ap.add_argument("--bmesh", nargs="*", default=None)
    ap.add_argument("--label", nargs="*", default=None)
    ap.add_argument("--subcortical", nargs="*", default=None)
    ap.add_argument("--tracts", nargs="*", default=None)
    args = ap.parse_args()

    only = set(args.only) if args.only else None
    def want(cat):
        return only is None or cat in only

    out = Path(args.out)
    bin_dir = out / "bin"
    bin_dir.mkdir(parents=True, exist_ok=True)

    # commit stamp for provenance — resolve the source repo relative to this file
    repo = Path(__file__).resolve().parents[6] / "teanijarv" / "yabplot"
    try:
        import subprocess
        commit = subprocess.check_output(
            ["git", "-C", str(repo), "rev-parse", "HEAD"], text=True).strip()
    except Exception:
        commit = "unknown"

    manifest = {
        "version": 1,
        "generator": "tools/convert/convert.py",
        "yabplot_version": getattr(yab, "__version__", "unknown"),
        "source_commit": commit,
        "registry_sha256_of_file": hashlib.sha256(REGISTRY_FILE.read_bytes()).hexdigest(),
        "categories": {},
    }

    # merge with an existing manifest so `--only <cat>` runs don't drop
    # categories that were converted earlier
    existing_path = out / "manifest.json"
    if existing_path.exists():
        try:
            old = json.loads(existing_path.read_text())
            for key in ("cortical", "bmeshes", "labels", "subcortical",
                        "tracts", "colormaps"):
                if key in old and key not in manifest:
                    manifest[key] = old[key]
        except Exception:
            pass

    # ---- cortical ----
    cortical_names = args.cortical if args.cortical is not None else ["aparc"]
    if want("cortical") or args.custom_cortical:
        if want("cortical"):
            for n in cortical_names:
                convert_cortical(n, bin_dir, manifest)
        if args.custom_cortical:
            convert_cortical(None, bin_dir, manifest, custom_dir=args.custom_cortical)

    # ---- bmesh ----
    bmesh_names = args.bmesh if args.bmesh is not None else ["midthickness"]
    if want("bmesh"):
        for n in bmesh_names:
            convert_bmesh(n, bin_dir, manifest)

    # ---- label ----
    label_names = args.label if args.label is not None else ["nomedialwall"]
    if want("label"):
        for n in label_names:
            convert_label(n, bin_dir, manifest)

    # ---- subcortical ----
    if want("subcortical") or args.custom_subcortical:
        sc_names = args.subcortical if args.subcortical is not None else []
        for n in sc_names:
            convert_subcortical(n, bin_dir, manifest)
        if args.custom_subcortical:
            convert_subcortical(None, bin_dir, manifest, custom_dir=args.custom_subcortical)

    # ---- tracts ----
    if want("tracts") or args.custom_tracts:
        tr_names = args.tracts if args.tracts is not None else []
        for n in tr_names:
            convert_tracts(n, bin_dir, manifest)
        if args.custom_tracts:
            convert_tracts(None, bin_dir, manifest, custom_dir=args.custom_tracts)

    # ---- colormaps ----
    if want("colormaps"):
        export_colormaps(bin_dir, manifest)

    manifest["categories"] = {k: sorted(v.keys()) for k, v in manifest.items()
                              if isinstance(v, dict) and k != "colormaps"}
    manifest_path = out / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=1))
    print(f"\nmanifest -> {manifest_path}")
    print(f"assets    -> {out}")


if __name__ == "__main__":
    main()
