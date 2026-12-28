From zero to a rendered brain figure. You need a bundler (Vite, Next.js, webpack — anything that resolves npm packages) and a DOM element to draw into.

## Install

```bash
pnpm add @brain.three.js/core three
# optional bindings:
pnpm add @brain.three.js/react   # or solid / vue / svelte
```

The package ships prebuilt ESM plus the detailed GLB atlas asset. `three` is external and should be installed by the application. Copy the GLB somewhere your application serves statically, because bundlers do not automatically publish files from `node_modules`:

```bash
mkdir -p public/brain-assets/models
cp node_modules/@brain.three.js/core/assets/models/brain.glb public/brain-assets/models/
```

## First anatomical plot

```ts
import { plotBrain } from '@brain.three.js/core';

const assets = { baseUrl: '/brain-assets/' };
const handle = await plotBrain(document.getElementById('brain')!, {
  atlas: 'brain',
  assets,
  systems: ['cortical'],
  data: {
    L_precentral_gyrus: 1.8,
    R_precentral_gyrus: 1.2,
    L_postcentral_gyrus: 0.9,
  },
  cmap: 'coolwarm',
  style: 'sculpted',
  views: ['left_lateral', 'right_lateral'],
});

const png = await handle.toPNG();
```

## First EEG overlay

Overlay coordinates are anatomical RAS millimetres: `x` right-positive, `y` anterior-positive, `z` superior-positive. The origin is the atlas anatomical bounding-box midpoint — a visualization origin, not MNI/scanner/AC-PC. Coordinates normally come from your acquisition or coregistration pipeline.

```ts
await plotBrain(container, {
  assets,
  systems: ['cortical'],
  showScaffold: true,
  eeg: {
    electrodes: [
      { name: 'Cz', position: [0, -10, 105], value: 1.4 },
      { name: 'C3', position: [-52, -10, 86], value: -0.8 },
      { name: 'C4', position: [52, -10, 86], value: 0.6 },
    ],
    radius: 2.5,
  },
  views: ['superior', 'left_lateral'],
});
```

The container must be empty except for plot-owned nodes. Use a fixed pixel `size` for deterministic PNG output, or omit it for the default 300×250 pixels per view.
