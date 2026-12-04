# 09 — Testing Strategy

- **Unit/integration** — `pnpm --filter @brain/landing test` (vitest)
  covers pure logic; WebGL paths are exercised manually since jsdom has
  no GL context.
- **Build gate** — `pnpm build` must produce a static `out/` export;
  CI runs lint + typecheck + test + build on every push.
- **Manual verification** — pointer ripple, orbit keys, count switching,
  play/pause and reduced-motion are verified in a real browser.
- **Asset discipline** — `brain.glb` <100 KB; raster assets regenerated
  from SVG sources, never hand-edited.
