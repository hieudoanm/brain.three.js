# @brain.three.js/core

Browser visualizations of the detailed multimodal brain.three.js whole-brain GLB, rendered with three.js. Package code is MIT licensed; bundled anatomical geometry is CC BY 4.0 with required HuBMAP/HRA attribution — see `DATA_LICENSES.md`.

The active core consumes exactly one self-contained GLB atlas from `packages/models`: `brain.glb`. It embeds 283 anatomical structure meshes, a scalp visualization scaffold, per-structure labels, colors, lookup tables, ontology metadata, units, provenance, and multimodal coordinate metadata.

> The original yabplot-compatible port has moved to the private archive at `drive/projects/yablot.js`. This package is no longer developed as a yabplot port or API-parity project. Some low-level rendering code retains yabplot-derived heritage and the MIT copyright notice in `LICENSE` must be preserved.

## Install

```bash
pnpm add @brain.three.js/core three   # workspace: "@brain.three.js/core": "workspace:*"
```

## Quick start

Copy `node_modules/@brain.three.js/core/assets/models/brain.glb` into your application's static assets as `brain-assets/models/brain.glb` (or serve the package `assets/` directory yourself), then pass its parent base URL:

```ts
import { plotBrain } from '@brain.three.js/core';

const assets = { baseUrl: '/brain-assets/' };
const handle = await plotBrain(document.getElementById('brain')!, {
  atlas: 'brain',
  assets,
  systems: ['cortical'],
});

// Continuous region-wise data, keyed by anatomical structure name:
await handle.update({
  data: {
    L_precentral_gyrus: 1.8,
    R_precentral_gyrus: 1.2,
    L_postcentral_gyrus: 0.9,
  },
  cmap: 'coolwarm',
  vminmax: [-2, 2],
});

handle.rotate({ yaw: 15 });
handle.setRotation({ yaw: 0, pitch: 0, roll: 0 });
const png = await handle.toPNG();
handle.dispose();
```

## Multimodal overlays

EEG electrodes, MEG sensors, fMRI sample points, fNIRS optodes/channels, and connectome networks use anatomical RAS millimetres (`x` right, `y` anterior, `z` superior):

```ts
await plotBrain(container, {
  assets,
  systems: ['cortical'],
  showScaffold: true,
  eeg: {
    electrodes: [
      { name: 'Cz', position: [0, -10, 105], value: 1.4 },
      { name: 'C3', position: [-52, -10, 86], value: -0.8 },
    ],
  },
});
```

Connectome nodes may use explicit positions or anatomical region centroids; weighted edges can be explicit or matrix-derived:

```ts
await plotBrain(container, {
  assets,
  systems: ['cortical'],
  connectome: {
    nodes: [
      { name: 'L motor', region: 'L_precentral_gyrus' },
      { name: 'R motor', region: 'R_precentral_gyrus' },
    ],
    edges: [{ source: 'L motor', target: 'R motor', value: 0.8 }],
    curvature: 0.25,
  },
});
```

Acquisition-specific positions are not embedded in the atlas; coregister your experimental coordinates into this frame. The embedded coordinate metadata defines the origin as the anatomical bounding-box midpoint: a visualization origin, not an MNI/template, scanner, or anterior-commissure origin.

## Current API

- `plotBrain(container, options)` — render detailed anatomy categorically or with region-wise scalar data and optional EEG/MEG/fMRI/fNIRS and connectome overlays. Supports an initial `rotation` option and live `rotate`/`setRotation` handle methods.
- `getAvailableResources()` / `getAtlasRegions()` / `fetchLut()` — inspect the embedded atlas.
- `loadGlbBrainAtlas()` / `parseGlbBrainAtlas()` — dependency-free GLB atlas loading.
- `loadColormap()` — small built-in colormaps: `coolwarm`, `viridis`, `plasma`, `greys`, `gray`.

The removed yabplot-era standalone plot functions (`plotVertexwise`, `plotSubcortical`, `plotConnectome`, `plotTracts`, `plotVoxelwise`) and converted binary atlas pipeline are archived in `drive/projects/yablot.js`. Connectome functionality is now exposed as a `plotBrain` overlay rather than through the legacy standalone API.

## Assets

`assets/models/brain.glb` is the distributable copy of the shared source artifact in `packages/models/atlases/`. It is copied automatically by `packages/models/scripts/generate.py` after successful validation. `pnpm --filter @brain.three.js/core sync:models` remains available as a manual repair/sync command, but is not part of the normal regeneration workflow.

When serving assets yourself, expose the GLB as `models/brain.glb` under the directory passed as `assets.baseUrl`.

## Development

```bash
pnpm install
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test
pnpm --filter @brain.three.js/core build
```
