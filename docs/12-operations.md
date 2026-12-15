# 12 — Operations

## Build & checks

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @brain.three.js/landing dev   # :3000 with basePath
```

Asset pipeline (Python, needs `uv`):

```bash
pnpm --filter @yabplot/core convert           # regenerate atlas bins
node packages/libs/core/scripts/fetch-assets.mjs  # heavy tract atlases
```

## Debugging

- **Plots fail with `Failed to fetch` on manifest.json** — the asset
  base is wrong: `moduleAssetBase()` must resolve to
  `<basePath>/assets/`; verify `sync-assets.mjs` ran and `public/assets/`
  exists.
- **Worker 404s (`vol.worker-*.js`)** — worker chunks must be synced
  next to the data assets under the same base; `resolveWorkerUrl()`
  maps the hashed filename onto `assets.baseUrl`.
- **Blank canvas / context loss** — too many live WebGL contexts
  (~16/browser): the gallery lazy-mounts and caches; dispose handles on
  unmount.
- **Cut-off or stretched brains** — viewport math is in CSS pixels
  (three.js applies `pixelRatio` internally — do not multiply again);
  `computeViewFrustum` must stay aspect-aware or views distort.
- **Heavy atlases 404** — expected unless `assets-extra/` is populated;
  manifest entries are flagged `bundled: false`.

## Known sharp edges

- `prepare` functions cannot cross the server→client boundary — gallery
  entries live in `gallery-client.tsx`, page files stay server components.
- `container.innerHTML = ''` wipes React-managed children — `BrainPlot`
  renders into a dedicated childless inner div.
- Retina displays (`devicePixelRatio > 1`) historically exposed
  double-scaled viewports — regression-test at `deviceScaleFactor: 2`.

## Security

- Fully static site; no backend, no telemetry, no user data. All assets
  are first-party generated binaries.
