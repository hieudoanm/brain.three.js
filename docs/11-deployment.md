# 11 — Deployment

- **CI** (`.github/workflows/ci.yaml`) — typecheck + lint + test + build
  for `packages/libs/*`, `packages/landing`,
  `packages/archive`; GitHub
  Pages deploy of the landing static export on push to `master`.
- **Site** — `packages/landing` static export under `basePath:
/brain.three.js` → `https://hieudoanm.github.io/brain.three.js/`.
- **Assets** — `packages/landing/scripts/sync-assets.mjs` (predev/
  prebuild) copies `packages/libs/core/assets/` + `dist/assets/*.worker-*`
  chunks into `public/assets/`; branding SVGs → `public/` via
  `assets/sync-assets.sh` (also renders `og.png` + `favicon.ico`).
- **basePath discipline** — `process.env.__NEXT_ROUTER_BASEPATH` feeds
  `moduleAssetBase()`; worker URLs resolve per-base at runtime, so the
  same build works at any deploy root.
