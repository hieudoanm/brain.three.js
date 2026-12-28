# AGENTS.md — packages/models

Shared Blender-generated model artifacts consumed by both
`packages/libs/typescript` and `packages/libs/python`.

## Layout

- `atlases/brainthree20.glb` — generated binary atlas artifact. Do not
  hand-edit.
- `atlases/brainthree20-preview.png` — generated visual preview. Do not
  hand-edit.
- `scripts/create_brainthree20.py` — deterministic Blender Python generator.
- `scripts/generate.mjs` — locates Blender and regenerates the GLB.
- `scripts/validate-models.mjs` — dependency-free GLB structural validation.

## Commands

```bash
pnpm --filter @brain.three.js/models generate
pnpm --filter @brain.three.js/models test
```

Set `BLENDER` if Blender is not at
`/Applications/Blender.app/Contents/MacOS/Blender` or on `PATH`.

## Conventions

- GLB is the distributable model format.
- Atlas metadata must remain embedded in glTF extras; region labels must remain
  in the `_REGION` vertex attribute.
- Keep generation deterministic and independent of yabplot resources.
