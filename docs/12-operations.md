# 12 — Operations

## Build & checks

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @brain/landing dev   # :3000 with basePath
```

## Debugging

- Blank canvas: check `BRAIN_MODEL_URL` resolves under the `/brain.three.js`
  basePath in production builds; verify `public/brain.glb` is <100 KB and
  served.
- Janky interaction: drop the particle count — 1M instances is the upper
  preset; per-instance attributes are the memory driver.
- Frozen animation: Space toggles the RAF loop; check `playing` state.

## Known sharp edges

- `sampleSurface()` depends on GLB triangle areas — a degenerate mesh
  yields clumped particles.
- `worldToLocal` matters: pointer hit points are transformed into the
  rotating `points` local space; regressions show as ripple offset.

## Security

- Fully static site; no backend, no telemetry, no user data.
