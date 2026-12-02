# AGENTS.md — packages/data

FlyWire whole-brain connectome (Drosophila, Zenodo record 10676866, release 783) → web-ready binaries for the landing explorer. Not a pnpm package — plain
Python scripts run via `uv`.

## Files

- `fetch.py` — downloads the record's files into `raw/` (gitignored; ~10.7 GB
  total, `flywire_synapses_783.feather` alone is 9.5 GB).
- `process.py` — streams the feathers, aggregates per-neuron stats, and writes
  into `../landing/public/data/`:
  - `overview.bin` — all 139,255 proofread neurons, stride 32 B
    (`<qfffII BBH`: id i64, xyz f32, pre/post u32, region u8, nt u8, pad).
    Region/NT index into the name tables in `neurons.json`; 255 = unknown.
    Centroid is NaN when the neuron has no synapses (JS must skip non-finite).
  - `neurons.bin` — sampled synapse clouds for the top `--top` neurons
    (default 6000), `--max-pts` per neuron (default 512), u16x3 quantized over
    `bbox` from `neurons.json`.
  - `neurons.json` — bbox, `regions`/`nts` name tables, and per-neuron records
    `{id, idx, offset, count, cx, cy, cz, pre, post, region, nt}`. `offset`/
    `count` index into `neurons.bin` points.

## Conventions

- Root IDs are uint64 (~7.2e17) — exceed JS `Number` safe int; keep them as
  strings/BigInt end to end.
- Pre and post positions are used respectively (`pre_pt_position_*` /
  `post_pt_position_*`) so each neuron's cloud traces its own site.
- Region = dominant neuropil (pre+post counts folded, rare → `other`);
  NT = dominant neurotransmitter weighted by synapse count from
  `proofread_connections` (Ach/GABA/Glut dominate, as expected).
- The synapses feather must be read via `pyarrow.ipc.open_file` batch-by-batch
  — it does not fit in RAM.

## Commands

```bash
python3 fetch.py                 # download raw release (skip: --no-synapses)
uv run --with pyarrow --with pandas --with numpy python process.py \
    --top 6000 --max-pts 512      # ~23 MB into landing/public/data/
```
