# 11 — Deployment

- **CI** (`.github/workflows/ci.yaml`) — landing build + GitHub Pages
  deploy on push to `master`.
- **Site** — `packages/landing` static export under `basePath:
  /brain.three.js` → `https://hieudoanm.github.io/brain.three.js/`.
- **Assets** — branding raster assets regenerated via
  `assets/svg-to-png.sh` and synced via `assets/sync-assets.sh`.
