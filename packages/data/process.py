#!/usr/bin/env python3
"""Build web-ready FlyWire neuron data for the landing explorer.

Reads the raw Zenodo 10676866 release in packages/data/raw/ and writes:

  packages/landing/public/data/overview.bin  — every proofread neuron,
      stride 32 B: id i64 | x,y,z f32 | pre u32 | post u32 | region u8 | nt u8 | pad u16
  packages/landing/public/data/neurons.bin   — sampled synapse clouds for the
      top --top neurons by synapse count, u16x3 quantized over the data bbox
  packages/landing/public/data/neurons.json  — metadata: bbox, region/nt name
      tables, and per-neuron records {id, idx, offset, count, centroid, pre,
      post, region, nt}

Run:  uv run --with pyarrow --with pandas --with numpy python process.py
"""

import argparse
import json
import struct
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.feather as ft

HERE = Path(__file__).parent
RAW = HERE / "raw"
OUT = HERE.parent / "landing" / "public" / "data"

NEUROPATHS = ["Ach", "GABA", "Glut", "Oct", "Ser", "DA"]


def load_ids() -> np.ndarray:
    """Sorted uint64 root IDs (dense index = position)."""
    ids = np.load(RAW / "proofread_root_ids_783.npy").astype(np.uint64)
    return np.sort(ids)


def to_idx(sorted_ids: np.ndarray, ids: np.ndarray) -> np.ndarray:
    """Map raw uint64 IDs to dense indices; -1 when absent."""
    pos = np.searchsorted(sorted_ids, ids)
    pos = np.clip(pos, 0, len(sorted_ids) - 1)
    ok = sorted_ids[pos] == ids
    return np.where(ok, pos, -1).astype(np.int64)


def dominant_neuropil(sorted_ids: np.ndarray, n: int):
    """Per-neuron dominant neuropil from the pre+post count feathers.

    Returns (folded_region_idx, region_labels). Rare neuropils fold into
    'other' so the palette stays small.
    """
    parts = []
    for kind, fname in [
        ("pre_pt_root_id", "per_neuron_neuropil_count_pre_783.feather"),
        ("post_pt_root_id", "per_neuron_neuropil_count_post_783.feather"),
    ]:
        df = ft.read_table(RAW / fname, columns=[kind, "neuropil", "count"]).to_pandas()
        df["idx"] = to_idx(sorted_ids, df[kind].to_numpy(dtype=np.uint64))
        df = df[df["idx"] >= 0]
        df["neuropil"] = df["neuropil"].astype("category")
        parts.append(
            df.groupby(["idx", "neuropil"], observed=True)["count"].sum().rename("n").reset_index()
        )
        del df

    g = pd.concat(parts, ignore_index=True)
    g = g.groupby(["idx", "neuropil"], observed=True)["n"].sum().reset_index()
    totals = g.groupby("neuropil", observed=True)["n"].sum()
    keep = set(totals[totals >= totals.sum() * 0.002].index)
    g["region"] = np.where(
        g["neuropil"].isin(keep), g["neuropil"].astype(str), "other"
    )

    # dominant region per neuron = row with max count
    g = g.sort_values("n", ascending=False).drop_duplicates("idx")
    labels = sorted(set(g["region"]))
    label_of = pd.Series({r: i for i, r in enumerate(labels)})
    folded = np.full(n, -1, dtype=np.int64)
    folded[g["idx"].to_numpy()] = g["region"].map(label_of).to_numpy()
    return folded, labels


def dominant_nt(sorted_ids: np.ndarray, n: int):
    """Per-neuron dominant neurotransmitter + pre/post synapse counts.

    Returns (nt_idx, pre_counts, post_counts); nt_idx -1 = unknown.
    """
    nt_cols = [f"{nt.lower()}_avg" for nt in NEUROPATHS]
    df = ft.read_table(
        RAW / "proofread_connections_783.feather",
        columns=["pre_pt_root_id", "post_pt_root_id", "syn_count"] + nt_cols,
    ).to_pandas()
    df[nt_cols] = df[nt_cols].fillna(0.0)

    pre_idx = to_idx(sorted_ids, df["pre_pt_root_id"].to_numpy(dtype=np.uint64))
    post_idx = to_idx(sorted_ids, df["post_pt_root_id"].to_numpy(dtype=np.uint64))
    w = df["syn_count"].to_numpy(dtype=np.float64)
    pm, qm = pre_idx >= 0, post_idx >= 0

    pre_c = np.bincount(pre_idx[pm], weights=w[pm], minlength=n)
    post_c = np.bincount(post_idx[qm], weights=w[qm], minlength=n)

    prof = np.zeros((len(NEUROPATHS), n))
    for j, col in enumerate(nt_cols):
        contrib = df[col].to_numpy(dtype=np.float64) * w
        prof[j] = np.bincount(pre_idx[pm], weights=contrib[pm], minlength=n)
    with np.errstate(invalid="ignore", divide="ignore"):
        frac = prof / np.where(pre_c > 0, pre_c, 1)
    dom = frac.argmax(axis=0).astype(np.int64)
    dom[(pre_c <= 0) | (frac.max(axis=0) < 0.1)] = -1
    return dom, pre_c.astype(np.int64), post_c.astype(np.int64)


def open_synapses():
    path = RAW / "flywire_synapses_783.feather"
    reader = pa.ipc.open_file(path)
    names = reader.schema.names

    def pick(*cands):
        for c in cands:
            if c in names:
                return c
        raise KeyError(f"none of {cands} in {names}")

    pre_c = pick("pre_pt_root_id", "pre_root_id", "pre_id")
    post_c = pick("post_pt_root_id", "post_root_id", "post_id")
    # each role gets its own site position (pre bouton vs post density)
    pre_xyz = tuple(pick(f"pre_pt_position_{a}") for a in "xyz")
    post_xyz = tuple(pick(f"post_pt_position_{a}") for a in "xyz")
    wanted = [pre_c, post_c, *pre_xyz, *post_xyz]
    return reader, wanted, (pre_xyz, post_xyz)


def pass1(sorted_ids, n):
    """Per-neuron synapse counts + coordinate sums + global bbox."""
    reader, wanted, (pre_xyz, post_xyz) = open_synapses()
    counts = np.zeros(n, dtype=np.int64)
    sums = np.zeros((n, 3), dtype=np.float64)
    mins = np.full(3, np.inf)
    maxs = np.full(3, -np.inf)
    print("synapses schema:", reader.schema.names)
    print(f"{reader.num_record_batches} record batches")

    for bi in range(reader.num_record_batches):
        t = pa.Table.from_batches([reader.get_batch(bi)]).select(wanted).to_pandas()
        pre_idx = to_idx(sorted_ids, t[wanted[0]].to_numpy(dtype=np.uint64))
        post_idx = to_idx(sorted_ids, t[wanted[1]].to_numpy(dtype=np.uint64))
        pre_p = [t[c].to_numpy(np.float64) for c in pre_xyz]
        post_p = [t[c].to_numpy(np.float64) for c in post_xyz]
        for k in range(3):
            mins[k] = min(mins[k], pre_p[k].min(), post_p[k].min())
            maxs[k] = max(maxs[k], pre_p[k].max(), post_p[k].max())
        for idx, pos in ((pre_idx, pre_p), (post_idx, post_p)):
            m = idx >= 0
            ii = idx[m]
            counts += np.bincount(ii, minlength=n)
            for k in range(3):
                sums[:, k] += np.bincount(ii, weights=pos[k][m], minlength=n)
        if (bi + 1) % 100 == 0:
            print(f"  pass1 batch {bi + 1}/{reader.num_record_batches}")
    return counts, sums, mins, maxs


def pass2(sorted_ids, n, counts, top_set, thresh, wanted, xyz_pair):
    """Emit kept (neuron_idx, x, y, z) rows for top neurons."""
    reader, _, _ = open_synapses()
    pre_xyz, post_xyz = xyz_pair
    rng = np.random.default_rng(0)
    kept_idx, kept_pos = [], []
    total = reader.num_record_batches
    for bi in range(total):
        t = pa.Table.from_batches([reader.get_batch(bi)]).select(wanted).to_pandas()
        u = rng.random(len(t))
        for idcol, xyz_cols in ((wanted[0], pre_xyz), (wanted[1], post_xyz)):
            idx = to_idx(sorted_ids, t[idcol].to_numpy(dtype=np.uint64))
            ok = (idx >= 0) & top_set[np.clip(idx, 0, None)]
            keep = ok & (u < thresh[np.clip(idx, 0, None)])
            if keep.any():
                pos = np.stack(
                    [t[c].to_numpy(np.float64)[keep] for c in xyz_cols], 1
                )
                kept_idx.append(idx[keep].astype(np.int64))
                kept_pos.append(pos)
        if (bi + 1) % 100 == 0:
            print(f"  pass2 batch {bi + 1}/{total}")
    idx_all = np.concatenate(kept_idx)
    pos_all = np.concatenate(kept_pos)
    srt = np.argsort(idx_all, kind="stable")
    return idx_all[srt], pos_all[srt]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--top", type=int, default=6000, help="neurons with point clouds")
    ap.add_argument("--max-pts", type=int, default=512, help="synapses kept per neuron")
    args = ap.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    sorted_ids = load_ids()
    n = len(sorted_ids)
    print(f"{n} proofread neurons")

    folded, region_labels = dominant_neuropil(sorted_ids, n)
    print(f"{len(region_labels)} region labels")
    nt_idx, pre_c, post_c = dominant_nt(sorted_ids, n)

    counts, sums, mins, maxs = pass1(sorted_ids, n)
    centroid = np.divide(
        sums, counts[:, None], out=np.full((n, 3), np.nan), where=counts[:, None] > 0
    )

    # ---- overview.bin: all neurons, stride 32 ----
    buf = bytearray()
    pos = centroid.astype("<f4")  # NaN stays NaN -> JS skips non-finite
    reg = np.where(folded >= 0, folded, 255).astype("<u1")
    nt = np.where(nt_idx >= 0, nt_idx, 255).astype("<u1")
    for i in range(n):
        buf += struct.pack(
            "<qfffII BBH",
            int(sorted_ids[i]),
            float(pos[i, 0]), float(pos[i, 1]), float(pos[i, 2]),
            int(pre_c[i]), int(post_c[i]),
            int(reg[i]), int(nt[i]), 0,
        )
    (OUT / "overview.bin").write_bytes(bytes(buf))
    print(f"overview.bin {len(buf) / 1e6:.1f} MB")

    # ---- detail clouds for top neurons ----
    order = np.argsort(-counts)
    chosen = order[: args.top]
    chosen_set = np.zeros(n, dtype=bool)
    chosen_set[chosen] = True
    thresh = np.minimum(1.0, args.max_pts / np.maximum(counts, 1))
    _, wanted, xyz_pair = open_synapses()

    idx_all, pos_all = pass2(sorted_ids, n, counts, chosen_set, thresh, wanted, xyz_pair)
    keep = chosen_set[idx_all]
    idx_all, pos_all = idx_all[keep], pos_all[keep]
    srt = np.argsort(idx_all, kind="stable")
    idx_all, pos_all = idx_all[srt], pos_all[srt]

    span = np.maximum(maxs - mins, 1e-9)
    q = np.clip((pos_all - mins) / span * 65535, 0, 65535).astype("<u2")
    (OUT / "neurons.bin").write_bytes(q.tobytes())
    print(f"neurons.bin {len(idx_all) * 6 / 1e6:.1f} MB ({len(idx_all)} points)")

    bounds = np.searchsorted(idx_all, np.arange(n + 1))
    cent = np.nan_to_num(centroid, nan=0.0)
    records = []
    for c in chosen:
        s, e = bounds[c], bounds[c + 1]
        records.append(
            {
                "id": str(int(sorted_ids[c])),
                "idx": int(c),
                "offset": int(s),
                "count": int(e - s),
                "cx": float(cent[c, 0]),
                "cy": float(cent[c, 1]),
                "cz": float(cent[c, 2]),
                "pre": int(pre_c[c]),
                "post": int(post_c[c]),
                "region": region_labels[int(folded[c])] if folded[c] >= 0 else None,
                "nt": NEUROPATHS[int(nt_idx[c])] if nt_idx[c] >= 0 else None,
            }
        )
    meta = {
        "version": 1,
        "source": "FlyWire whole-brain connectome, Zenodo 10676866 (783)",
        "neurons_total": n,
        "bbox": {"min": mins.tolist(), "max": maxs.tolist()},
        "regions": region_labels,
        "nts": NEUROPATHS,
        "neurons": records,
    }
    (OUT / "neurons.json").write_text(json.dumps(meta))
    print(f"neurons.json: {len(records)} detailed neurons")


if __name__ == "__main__":
    main()
