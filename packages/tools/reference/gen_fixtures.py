#!/usr/bin/env python3
"""Generate numeric fixtures for the JS unit tests.

Dumps small synthetic cases computed with the real yabplot code into
test/fixtures/*.json. Re-run after changing the Python sources.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "teanijarv" / "yabplot"))

from yabplot.mesh import (  # noqa: E402
    apply_dilation,
    apply_internal_blur,
    get_adj,
    get_puzzle_pieces,
    get_region_boundaries,
    get_smooth_mask,
    map_values_to_surface,
)

OUT = Path(__file__).resolve().parents[2] / "test" / "fixtures"
OUT.mkdir(parents=True, exist_ok=True)


def dump(name, obj):
    (OUT / f"{name}.json").write_text(json.dumps(obj))
    print(f"  {name}.json")


def f32(a):
    a = np.asarray(a, dtype=np.float64)

    def conv(x):
        if np.isnan(x):
            return None
        return round(float(x), 6)

    return np.vectorize(conv, otypes=[object])(a).tolist()


def main():
    # ---- synthetic mesh: two triangles fan (tetrahedron-like open fan) --
    # a small closed-ish mesh: octahedron (8 faces, 6 vertices)
    v = np.array(
        [
            [1, 0, 0], [-1, 0, 0], [0, 1, 0],
            [0, -1, 0], [0, 0, 1], [0, 0, -1],
        ],
        dtype=float,
    )
    f = np.array(
        [
            [0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4],
            [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5],
        ],
        dtype=np.int64,
    )

    # ---- get_smooth_mask fixture ----
    data = np.array([1.0, 0.0, 1.0, 0.0, 1.0, 0.0])
    sm = get_smooth_mask(f, data, iterations=4)
    dump("smooth_mask", {"vertices": f32(v), "faces": f.tolist(), "data": f32(data), "out": f32(sm)})

    # ---- apply_dilation fixture ----
    d = np.array([1.0, np.nan, 2.0, np.nan, np.nan, 3.0])
    dil = apply_dilation(f, d, iterations=2)
    dump("dilation", {"data": f32(d), "out": [None if np.isnan(x) else float(x) for x in dil]})

    # ---- apply_internal_blur fixture ----
    bl = np.array([1.0, 1.0, 2.0, 2.0, np.nan, np.nan])
    adj = get_adj(f, len(v))
    # border verts: replicate internal logic quickly via unique edge diff
    blur = apply_internal_blur(f, bl, iterations=2, weight=0.3)
    dump("internal_blur", {"data": f32(bl), "out": f32(blur)})

    # ---- map_values_to_surface fixture ----
    target = np.array([1, 2, 1, 2, 3, 1], dtype=int)
    lut_ids = np.array([1, 2, 3])
    lut_names = ["Unknown", "a", "b", "c"]
    mv = map_values_to_surface({"a": 10.0, "c": 30.0}, target, lut_ids, lut_names)
    mv_arr = map_values_to_surface([1.0, 2.0, 3.0], target, lut_ids, lut_names)
    dump(
        "map_values",
        {
            "target": target.tolist(),
            "lut_ids": lut_ids.tolist(),
            "lut_names": lut_names,
            "dict_out": f32(mv),
            "array_out": f32(mv_arr),
            "none_out": f32(map_values_to_surface(None, target, lut_ids, lut_names)),
        },
    )

    # ---- get_puzzle_pieces fixture (small mesh, few classes) ----
    pv_raw = np.array([1.0, 1.0, 2.0, 2.0, np.nan, np.nan])
    base, pieces = get_puzzle_pieces(v, f, pv_raw)
    piece = pieces[0]
    pts = np.asarray(piece.points)
    dat = np.asarray(piece["Data"])
    dump(
        "puzzle_pieces",
        {
            "n_vertices": int(len(pts)),
            "n_faces": int(piece.n_faces),
            "data_nonan": int(np.sum(~np.isnan(dat))),
            "data_min": float(np.nanmin(dat)),
            "data_max": float(np.nanmax(dat)),
            # sample of positions+data for spot checks
            "sample": [
                {"p": f32(pts[i]), "d": None if np.isnan(dat[i]) else float(dat[i])}
                for i in range(0, len(pts), max(1, len(pts) // 16))
            ],
        },
    )

    # ---- get_region_boundaries fixture ----
    labels = np.array([1, 1, 2, 2, 3, 3], dtype=int)
    vals = np.array([0.5, 0.5, 1.5, 1.5, np.nan, np.nan])
    b = get_region_boundaries(v, f, labels, values=vals, include_nan=True)
    if b is None:
        dump("region_boundaries", {"n_points": 0, "points": [], "segments": []})
    else:
        pts = np.asarray(b.points)
        lines = np.asarray(b.lines).reshape(-1, 3)
        segs = lines[:, 1:].astype(int).tolist()
        dump(
            "region_boundaries",
            {
                "n_points": int(len(pts)),
                "points": f32(pts),
                "segments": segs,
            },
        )

    print(f"fixtures -> {OUT}")


if __name__ == "__main__":
    main()
