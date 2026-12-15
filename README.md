# brain.three.js

[![CI](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml?branch=master) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![brain.three.js — TypeScript port of yabplot](assets/branding/png/og.png)

Interactive 3D brain visualizations for the web — a TypeScript port of
[teanijarv/yabplot](https://github.com/teanijarv/yabplot) built on three.js.

**Live demo:** <https://hieudoanm.github.io/brain.three.js/> ·
**Gallery:** <https://hieudoanm.github.io/brain.three.js/gallery/>

Topics: `neuroimaging`, `brain`, `visualization`, `threejs`, `webgl`, `typescript`

## Table of Contents

- [Features](#features)
- [Gallery](#gallery)
- [Get Started](#get-started)
- [Packages](#packages)
- [Commands](#commands)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Six plot functions** — `plotCortical`, `plotVertexwise`, `plotSubcortical`,
  `plotConnectome`, `plotTracts`, `plotVoxelwise` — matching the Python
  yabplot API, with orthographic multi-view layouts and per-view cameras.
- **30 bundled atlases** — cortical parcellations, subcortical structures,
  connectivity matrices and tractography, shipped as compact binary assets.
- **Publication styling** — nine render styles (sculpted, matte, sketch,
  glossy…), colormaps, contours, region outlines, colorbars and `toPNG()`
  export at exact pixel sizes.
- **Web Worker pipeline** — NIfTI parsing, volume sampling, surface
  projection, marching cubes and voxelwise extraction run off the main thread.
- **Framework bindings** — `@yabplot/react`, `@yabplot/solid`,
  `@yabplot/vue` and `@yabplot/svelte`, each with a hook/composable plus an
  unstyled `YabPlot` component (lazy-mount, skeleton and error-state
  handling built in).
- **Live showcase** — the landing site renders every plot function in the
  browser, with per-plot PNG download.

## Gallery

Live WebGL renders from the [gallery](https://hieudoanm.github.io/brain.three.js/gallery/) — sources in [`assets/plots/`](assets/plots/):

|                   Cortical atlas                   |                    Sculpted                     |                    Matte + blur                     |
| :------------------------------------------------: | :---------------------------------------------: | :-------------------------------------------------: |
| ![cortical atlas](assets/plots/cortical-atlas.png) | ![sculpted](assets/plots/cortical-sculpted.png) | ![matte blur](assets/plots/cortical-matte-blur.png) |

|                    Contours                     |                Vertex-wise                 |                 Subcortical                  |
| :---------------------------------------------: | :----------------------------------------: | :------------------------------------------: |
| ![contours](assets/plots/cortical-contours.png) | ![vertexwise](assets/plots/vertexwise.png) | ![subcortical](assets/plots/subcortical.png) |

|                 Connectome                 |               Tracts               |                Voxelwise                 |
| :----------------------------------------: | :--------------------------------: | :--------------------------------------: |
| ![connectome](assets/plots/connectome.png) | ![tracts](assets/plots/tracts.png) | ![voxelwise](assets/plots/voxelwise.png) |

## Get Started

Install the release tarball (see [RELEASE.md](RELEASE.md) for the permanent URL):

```json
{
  "dependencies": {
    "@yabplot/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-core-0.0.1.tgz"
  }
}
```

```ts
import { plotCortical } from '@yabplot/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8 },
  cmap: 'coolwarm'
});
const png = await handle.toPNG(); // PNG data URL incl. colorbar
handle.dispose();
```

React, Solid, Vue and Svelte consumers add the matching `@yabplot/*`
bindings package and mount `<YabPlot kind="cortical" options={…} />` —
see each package's README.

Atlas binaries must be served over HTTP and passed via `assets.baseUrl`
(the landing site does this automatically). See
`packages/libs/core/README.md` for the full API and
`packages/libs/core/DATA_LICENSES.md` for atlas provenance.

## Packages

| Path                    | Package                   | Purpose                                                                                            |
| ----------------------- | ------------------------- | -------------------------------------------------------------------------------------------------- |
| `packages/libs/core/`   | `@yabplot/core`           | Core visualization library — the yabplot.js port (three.js, Web Workers for volumes).              |
| `packages/libs/react/`  | `@yabplot/react`          | React bindings — `useYabPlot` hook + `YabPlot` component over `@yabplot/core`.                     |
| `packages/libs/solid/`  | `@yabplot/solid`          | Solid bindings — `createYabPlot` + `YabPlot` component over `@yabplot/core`.                       |
| `packages/libs/vue/`    | `@yabplot/vue`            | Vue bindings — `useYabPlot` composable + `YabPlot` component over `@yabplot/core`.                 |
| `packages/libs/svelte/` | `@yabplot/svelte`         | Svelte bindings — `createYabPlot` (stores) + `YabPlot` component over `@yabplot/core`.             |
| `packages/landing/`     | `@brain.three.js/landing` | Next.js 16 static-export site showcasing the libraries (`/gallery`, `/docs`). GitHub Pages deploy. |

## Commands

```bash
pnpm install
pnpm --filter @brain.three.js/landing dev   # site on :3000
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Contributing

Conventions: pnpm workspace + Turborepo, Conventional Commits (Husky +
commitlint), strict TypeScript, Node `26.15.0`, pnpm `12.29.0`.

`packages/libs/core/assets/` is generated — do not hand-edit; the converter
lives in `packages/tools/convert/`. React/Solid bindings stay headless:
styling belongs to the consumer.

## License

MIT — see [LICENSE](LICENSE). Atlas/mesh provenance and upstream licenses are
documented in `packages/libs/core/DATA_LICENSES.md`.
