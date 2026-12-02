## Package layout

`@brain.three.js/core` is a plain ESM library — no framework runtime, no CSS, no DOM assumptions beyond a container element. It works anywhere JavaScript runs in a browser.

```
node_modules/@brain.three.js/core/
├── dist/index.js          # bundled ESM entry (~108 kB, three.js external)
├── dist/assets/*.worker-*.js # Web Worker chunks (vol + voxel)
└── assets/                  # atlas binaries + manifest.json (~56 MB)
```

## Bundlers

Any bundler that understands ESM works — Vite, webpack, Rollup, esbuild, Next.js, Astro. `three` is external, so make sure your app already depends on it (the library uses `three` and `three/addons`).

```ts
// dynamic import keeps three.js out of the initial bundle
const { plotCortical } = await import('@brain.three.js/core');
```

## Web Workers

Volume sampling (`sampleVolumeAtPoints`), tract projection and voxelwise extraction spawn Web Workers from `dist/assets/*.worker-*.js`. At runtime the worker file name is resolved against your `assets.baseUrl`, so **the worker chunks must be served from the same directory as `manifest.json`**:

```ts
// copy both into your static host, e.g. public/brain-assets/
//   public/brain-assets/manifest.json
//   public/brain-assets/bin/…
//   public/brain-assets/vol.worker-*.js
//   public/brain-assets/voxel.worker-*.js

plotVoxelwise(el, {
  nii,
  assets: { baseUrl: '/brain-assets/' },
});
```

If you only use the surface plots (`plotCortical`, `plotSubcortical`, `plotConnectome`, `plotVertexwise` with precomputed data, `plotTracts`), workers are never instantiated and you can skip copying them.

## Without a bundler

Serve `dist/index.js` and `assets/` from the same origin and import it directly:

```html
<script type="module">
  import { plotCortical } from '/vendor/index.js';
  const handle = await plotCortical(document.getElementById('brain'), {
    atlas: 'aparc',
    assets: { baseUrl: '/vendor/assets/' },
  });
</script>
```

Worker chunks still need to sit next to `manifest.json` for volume features.

## TypeScript

Types ship in `dist/index.d.ts` — `import type { CorticalOptions, PlotHandle }` works out of the box. All options interfaces are exported alongside their plot function.

## Peer dependency

`three` is a peer dependency (`^0.1xx` — see `package.json`). The library only uses core three.js plus `three/addons` loaders; no other runtime dependencies.
