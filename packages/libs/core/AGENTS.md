# AGENTS.md — packages/libs/core

`@brain.three.js/core` — TypeScript port of [teanijarv/yabplot](https://github.com/teanijarv/yabplot) to three.js for the browser. See `README.md` for the API and `AUDIT.md` for the Python→TS feature mapping. MIT licensed.

## Commands

```bash
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test      # vitest — needs assets/ present
pnpm --filter @brain.three.js/core build     # tsc declarations + vite lib build → dist/
pnpm --filter @brain.three.js/core convert   # re-run ../../tools/convert (uv + Python)
```

## Layout

- `src/` — library source; `src/index.ts` is the public API surface.
- `assets/` — converted atlases/colormaps (~57 MB, committed).
- `assets-extra/` — heavy tract atlases (~1.3 GB, **gitignored**; populate via `node scripts/fetch-assets.mjs` or `pnpm convert -- --only tracts --tracts …`).
- `../../tools/` — asset pipeline (sibling package, not part of this one): `convert/` is the Python converter (uv project) registry zips → binary bins; `reference/` generates the numeric test fixtures.
- `test/` — vitest unit tests + Python-generated numeric fixtures.

## Conventions

- Strict TypeScript, ESM, three.js only — no UI framework, no scene-graph libs.
- Volumes/projection/marching-cubes run in Web Workers (`src/worker/`).
- `dist/index.js` is the bundled ESM entry. Workers use `?worker&url` + `resolveWorkerUrl()` (`src/data/manifest.ts`): the emitted `/assets/<name>.worker-*.js` file name is resolved against `assets.baseUrl` at runtime, so consumers must serve the `dist/assets/*.worker-*.js` chunks alongside the data assets under the same base (the landing does via `scripts/sync-assets.mjs`).

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm build` green.
