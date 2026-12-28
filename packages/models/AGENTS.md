# AGENTS.md — packages/models

Shared whole-brain model artifacts consumed by both `packages/libs/typescript`
and `packages/libs/python`.

This directory is Python-only. Generation, orchestration, validation, reference
fetching, and artifact distribution must remain Python scripts managed with uv;
do not add JavaScript tooling or a `package.json` here.

## Layout

- `atlases/brain.glb` — generated binary atlas artifact. Do not hand-edit.
- `atlases/brain-preview.png` — generated visual preview. Do not hand-edit.
- `references/` — pinned, hash-verified Human Reference Atlas input GLBs. They
  are tracked for reproducible generation; `scripts/fetch_references.py` can
  restore or verify them.
- `scripts/create_brain.py` — deterministic reference-to-GLB generator.
- `scripts/fetch_references.py` — downloads and hash-verifies the two CC-BY-4.0
  HRA reference GLBs.
- `scripts/generate.py` — regenerates and validates `brain.glb`, renders the
  preview, removes stale distributed GLBs, and copies exactly one artifact into
  the TypeScript core and Python package asset directories.
- `scripts/render_brain_preview.py` — Blender preview renderer.
- `scripts/validate_models.py` — dependency-free GLB structural/geometric
  validation.
- `pyproject.toml`, `.python-version`, `uv.lock` — uv project configuration.

## Commands

```bash
uv --directory packages/models sync --locked
uv --directory packages/models run python scripts/fetch_references.py
uv --directory packages/models run python scripts/generate.py
uv --directory packages/models run python scripts/validate_models.py
```

Root conveniences: `pnpm models:generate` and `pnpm models:test`.

Set `BLENDER` if Blender is not at
`/Applications/Blender.app/Contents/MacOS/Blender` or on `PATH`. Blender is only
needed for preview rendering.

## Conventions

- `brain.glb` is the only distributable atlas. Do not resurrect separate
  `brainthree20` or `brainthree141` artifacts.
- Atlas metadata must remain embedded in glTF extras; structure labels must
  remain in the `_REGION` vertex attribute.
- Preserve CC-BY-4.0 attribution for the Human Reference Atlas source anatomy in
  metadata and documentation, and clearly indicate modifications.
- Keep generation deterministic and independent of yabplot resources.
- Do not claim clinical/scientific/individual-subject validity; the atlas is a
  reference-derived visualization model.
- After changing the generator, regenerate the model so all distributable copies
  stay byte-identical.
