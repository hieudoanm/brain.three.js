# @brain.three.js/core

Independent browser visualizations for Blender-generated brain atlases, rendered with three.js. MIT licensed.

The active core consumes self-contained GLB atlases from `packages/models`. The first atlas, `brainthree20`, embeds both cortical hemisphere meshes, per-vertex region labels, region colours, lookup tables, and provenance metadata in one binary glTF file.

> The original yabplot-compatible port has moved to the private archive at `drive/projects/yablot.js`. This package is no longer developed as a yabplot port or API-parity project. Some low-level rendering code retains yabplot-derived heritage and the MIT copyright notice in `LICENSE` must be preserved.

## Install

```bash
pnpm add @brain.three.js/core three   # workspace: "@brain.three.js/core": "workspace:*"
```

## Quick start

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'brainthree20',
});

// Continuous region-wise data, keyed by embedded region name:
await handle.update({
  data: {
    L_sensorimotor: 1.2,
    R_sensorimotor: 0.8,
    L_frontal_pole: -0.5,
  },
  cmap: 'coolwarm',
  vminmax: [-1.5, 1.5],
});

const png = await handle.toPNG();
handle.dispose();
```

## Current API

- `plotCortical(container, options)` — render a GLB cortical atlas categorically or with region-wise scalar data.
- `getAvailableResources()` / `getAtlasRegions()` / `fetchLut()` — inspect embedded atlases.
- `loadGlbCorticalAtlas()` / `parseGlbCorticalAtlas()` — dependency-free GLB atlas loading.
- `loadColormap()` — small built-in colormaps: `coolwarm`, `viridis`, `plasma`, `greys`, `gray`.

The removed yabplot-era plot functions (`plotVertexwise`, `plotSubcortical`, `plotConnectome`, `plotTracts`, `plotVoxelwise`) and converted binary atlas pipeline are archived in `drive/projects/yablot.js`; they are not part of this package.

## Assets

`assets/models/brainthree20.glb` is the distributable copy of the shared source artifact in `packages/models/atlases/`. It is copied automatically by `packages/models/scripts/generate.py` after a successful Blender export. `pnpm --filter @brain.three.js/core sync:models` remains available as a manual repair/sync command, but is not part of the normal regeneration workflow.

When serving assets yourself, expose the GLB as `models/brainthree20.glb` under the directory passed as `assets.baseUrl`.

## Development

```bash
pnpm install
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test
pnpm --filter @brain.three.js/core build
```
