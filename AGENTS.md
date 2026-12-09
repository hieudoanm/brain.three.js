# AGENTS.md — brain.three.js

Guidance for AI agents working in this repository.

brain.three.js: interactive 3D brain visualizations built with Three.js.
Currently one package — the landing site that showcases the `BrainCanvas`
component.

## Structure

- `packages/landing` — `@brain/landing`, Next.js 16 static export under
  `basePath: /brain.three.js`, deployed to GitHub Pages. See its `AGENTS.md`.
- `packages/data` — FlyWire connectome pipeline (fetch.py downloads Zenodo
  10676866 into gitignored `raw/`, process.py emits web-ready bins into
  `landing/public/data/`). See its `AGENTS.md`.
- `assets/` — branding SVG sources; `svg-to-png.sh` regenerates PNGs,
  `sync-assets.sh` copies into `packages/landing/public/`.
- `docs/` — product spec.
- `.github/workflows/ci.yaml` — landing build + GitHub Pages deploy.

## Commands

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @brain/landing dev      # dev server on :3000
```

## Conventions

- pnpm workspace + Turborepo; commit messages are Conventional Commits
  (commitlint enforced via Husky).
- WebGL code stays in client components; keep `BrainCanvas` dependency-light
  (three only — no animation/scene-graph helper libs).
- `public/brain.glb` is the only binary asset; keep it small (<100 KB).

## Validation

`pnpm typecheck` + `pnpm lint` + `pnpm test` + `pnpm build` green.
