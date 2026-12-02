From zero to a rendered brain figure. You need a bundler (Vite, Next.js, webpack — anything that resolves npm packages) and a DOM element to draw into.

## Install

```bash
pnpm add @brain.three.js/core
# or: npm install @brain.three.js/core
# Bindings: pnpm add @brain.three.js/react   (or @brain.three.js/solid)
```

The package ships prebuilt ESM (`dist/index.js`) plus its atlas assets (`assets/`, ~56 MB). Three.js is a peer dependency — install it too if your project doesn't already:

```bash
pnpm add three
```

## First plot

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8, '7Networks_LH_Default_PFC': -0.4 },
  cmap: 'coolwarm',
  style: 'sculpted',
  views: ['left_lateral', 'right_lateral'],
});

// PNG data URL including the colorbar — ready for <img> or download
const png = await handle.toPNG();

// later: handle.dispose() frees the WebGL context
```

The plot renders into the element you pass — size it with the `size` option (`{ width, height }` in pixels) or let it fill a styled container.

## Where do the assets come from?

Atlas binaries (surface meshes, region labels, colormaps) are fetched over HTTP at runtime — they are **not** bundled into the JS. The library resolves them relative to the module by default; if that fails (CDN bundles, custom hosting, a `basePath` deployment), pass an explicit base URL:

```ts
plotCortical(el, {
  atlas: 'aparc',
  assets: { baseUrl: 'https://cdn.example.com/brain-assets/' },
});
```

See [Assets & atlases](/docs/guides/assets/) for the full story, including the 1.3 GB of heavy tract atlases that are **not** bundled.

## Next steps

- Pick a plot type: [plotCortical](/docs/plots/core/cortical/), [plotVertexwise](/docs/plots/core/vertexwise/), [plotSubcortical](/docs/plots/core/subcortical/), [plotConnectome](/docs/plots/core/connectome/), [plotTracts](/docs/plots/core/tracts/), [plotVoxelwise](/docs/plots/core/voxelwise/).
- Tune the look: [shared options](/docs/reference/options/) — views, styles, contours, outlines, colormaps.
- Working with NIfTI volumes: [Volumes & workers](/docs/guides/volumes/).
- Live examples of every feature: the [gallery](/gallery/).
