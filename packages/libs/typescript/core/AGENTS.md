# AGENTS.md — packages/libs/typescript/core

`@brain.three.js/core` — independent browser renderer for Blender-generated GLB brain atlases. It is no longer the yabplot port; that historical implementation is archived at `drive/projects/yablot.js`.

## Commands

```bash
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test
pnpm --filter @brain.three.js/core build
pnpm --filter @brain.three.js/core sync:models  # manual repair; model generation normally copies assets
```

## Layout

- `src/` — library source; `src/index.ts` is the public API surface.
- `src/data/glb.ts` — dependency-free GLB parser and brain atlas loader.
- `src/plots/cortical.ts` — current plot implementation.
- `assets/models/` — distributable GLB copies written automatically by model generation from `packages/models/atlases`.
- `test/` — vitest unit tests for the GLB atlas path.

## Conventions

- Strict TypeScript, ESM, three.js only — no UI framework, no scene-graph libs.
- Keep the runtime independent of the old yabplot manifest/binary-asset pipeline. Self-contained GLB metadata is the native atlas format.
- `brainthree20` is procedural/stylized, not anatomically validated. Do not imply clinical or scientific anatomical accuracy.
- Preserve yabplot MIT copyright attribution for inherited low-level rendering code even though the project direction is independent.

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm build` green.
