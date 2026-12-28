# AGENTS.md — packages/libs/typescript/core

`@brain.three.js/core` — dependency-light browser renderer for the consolidated
multimodal `brain.glb` atlas. MIT-licensed package code; anatomical geometry is
CC BY 4.0 with attribution documented in `DATA_LICENSES.md`.

## Commands

```bash
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test      # vitest — needs assets/models/brain.glb
pnpm --filter @brain.three.js/core build     # tsc declarations + vite lib build → dist/
```

## Layout

- `src/` — library source; `src/index.ts` is the public API surface.
- `src/data/glb.ts` — dependency-free GLB/accessor parser and multimodal brain
  atlas loader.
- `src/plots/brain.ts` — `plotBrain`, anatomy selection, scalar region data,
  and EEG/MEG/fMRI/fNIRS/connectome overlay primitives.
- `src/render/` — orthographic multi-view WebGL renderer, materials, colorbar.
- `assets/models/brain.glb` — generated distributable artifact copied by
  `packages/models/scripts/generate.py`; do not hand-edit.
- `test/` — vitest structural loading tests.

## Conventions

- Strict TypeScript, ESM, three.js only — no UI framework or scene-graph libs.
- `brain.glb` is the only active atlas. Do not reintroduce `brainthree20`,
  `brainthree141`, `plotCortical`, or yabplot-era binary asset loading here.
- Overlay positions are atlas-centered anatomical RAS millimetres (`x` right,
  `y` anterior, `z` superior); the origin is the atlas bounding-box midpoint,
  not MNI/scanner/AC-PC. Do not silently invent acquisition-specific sensor positions.
- The plot container is owned by the renderer and must remain childless of
  framework-rendered nodes.
- Preserve the Human Reference Atlas CC-BY-4.0 attribution in data
  documentation and package contents.

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm build` green.
