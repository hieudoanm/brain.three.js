# AGENTS.md — packages/models

Shared Blender-generated model artifacts consumed by both
`packages/libs/typescript` and `packages/libs/python`.

This directory is Python-only. Generation, orchestration, validation, and
artifact distribution must remain Python scripts managed with uv; do not add
JavaScript tooling or a `package.json` here.

## Layout

- `atlases/brainthree20.glb` — generated binary atlas artifact. Do not
  hand-edit.
- `atlases/brainthree20-preview.png` — generated visual preview. Do not
  hand-edit.
- `scripts/create_brainthree20.py` — deterministic Blender Python generator.
- `scripts/generate.py` — locates Blender, regenerates the GLB, and copies GLB
  artifacts into the TypeScript core and Python package asset directories.
- `scripts/validate_models.py` — dependency-free GLB structural/geometric
  validation.
- `pyproject.toml`, `.python-version`, `uv.lock` — uv project configuration.

## Commands

```bash
uv --directory packages/models sync --locked
uv --directory packages/models run python scripts/generate.py
uv --directory packages/models run python scripts/validate_models.py
```

Root conveniences: `pnpm models:generate` and `pnpm models:test`.

Set `BLENDER` if Blender is not at
`/Applications/Blender.app/Contents/MacOS/Blender` or on `PATH`.

## Conventions

- GLB is the distributable model format.
- Atlas metadata must remain embedded in glTF extras; region labels must remain
  in the `_REGION` vertex attribute.
- Keep generation deterministic and independent of yabplot resources.
- Generated meshes must remain closed, edge-manifold, outward-facing, and
  anatomically caveated as procedural/stylized.
- After changing the generator, regenerate the model so all distributable copies
  stay byte-identical.
