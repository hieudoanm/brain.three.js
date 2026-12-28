# brain.three.js

[![CI / Node](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-node.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-node.yaml?branch=master)
[![CI / Landing](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-landing.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-landing.yaml?branch=master)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![brain.three.js — independent Three.js brain atlases](assets/branding/png/og.png)

Interactive 3D brain visualizations for the web, built around original
Blender-generated GLB atlases and rendered with three.js. The repository is
intentionally independent from the historical yabplot-compatible implementation;
that archived port now lives privately in `drive/projects/yablot.js`.

**Live demo:** <https://hieudoanm.github.io/brain.three.js/> · **Gallery:**
<https://hieudoanm.github.io/brain.three.js/gallery/>

Topics: `brain`, `visualization`, `threejs`, `webgl`, `typescript`, `python`,
`gltf`, `blender`

## Table of Contents

- [Features](#features)
- [Gallery](#gallery)
- [Get Started](#get-started)
- [Packages](#packages)
- [Models](#models)
- [Commands](#commands)
- [Contributing](#contributing)
- [Provenance and caveats](#provenance-and-caveats)
- [License](#license)

## Features

- **Original GLB atlas format** — meshes, `_REGION` per-vertex labels, LUT
  colours, units, and provenance metadata travel in one self-contained glTF
  binary.
- **brainthree20 atlas** — a deterministic Blender-generated bilateral cortical
  macro-atlas with 20 regions (10 left + 10 right) and 10,242 vertices per
  hemisphere.
- **`plotCortical`** — categorical atlas views or continuous region-wise data,
  with orthographic multi-view layouts, contours, outlines, nine material
  styles, colorbars and exact-size `toPNG()` export.
- **Dependency-free GLB parsing** — both TypeScript and Python read the same GLB
  artifact without heavyweight glTF dependencies.
- **Framework bindings** — `@brain.three.js/react`, `@brain.three.js/solid`,
  `@brain.three.js/vue` and `@brain.three.js/svelte`, each with a
  hook/composable plus an unstyled `BrainPlot` component.
- **Live showcase** — the landing site renders the active cortical workflows in
  the browser, with per-plot PNG download.

## Gallery

Live WebGL renders from the
[gallery](https://hieudoanm.github.io/brain.three.js/gallery/) — sources in
[`assets/plots/`](assets/plots/):

|                   Cortical atlas                   |                    Sculpted                     |                    Matte + blur                     |
| :------------------------------------------------: | :---------------------------------------------: | :-------------------------------------------------: |
| ![cortical atlas](assets/plots/cortical-atlas.png) | ![sculpted](assets/plots/cortical-sculpted.png) | ![matte blur](assets/plots/cortical-matte-blur.png) |

|                    Contours                     |                        Glossy contours                        |                   Sketch                    |
| :---------------------------------------------: | :-----------------------------------------------------------: | :-----------------------------------------: |
| ![contours](assets/plots/cortical-contours.png) | ![glossy contours](assets/plots/cortical-contours-glossy.png) | ![sketch](assets/plots/cortical-sketch.png) |

## Get Started

Install the release tarball (see [RELEASE.md](RELEASE.md) for the permanent
URLs):

```json
{
  "dependencies": {
    "@brain.three.js/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-core-0.0.1.tgz",
    "three": "^0.184.0"
  }
}
```

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'brainthree20',
  data: {
    L_sensorimotor: 1.2,
    R_sensorimotor: 0.8,
    L_frontal_pole: -0.5,
  },
  cmap: 'coolwarm',
  vminmax: [-1.5, 1.5],
});

const png = await handle.toPNG(); // PNG data URL incl. colorbar
handle.dispose();
```

Omit `data` for a categorical atlas view. React, Solid, Vue and Svelte consumers
can install the matching bindings package and mount
`<BrainPlot kind="cortical" options={…} />` — see each package README.

The GLB is served as a static asset. Expose it as `models/brainthree20.glb`
below the directory passed in `assets.baseUrl`; the landing site's sync script
does this automatically. See `packages/libs/typescript/core/README.md` and the
hosted docs for details.

## Packages

| Path                               | Package                   | Purpose                                                                    |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| `packages/models/`                 | `brainthree-models`       | Python/uv-only Blender GLB atlas generation, validation, and distribution. |
| `packages/libs/typescript/core/`   | `@brain.three.js/core`    | Core browser renderer and dependency-free TypeScript GLB atlas loader.     |
| `packages/libs/typescript/react/`  | `@brain.three.js/react`   | React bindings — `useBrainPlot` hook + `BrainPlot` component.              |
| `packages/libs/typescript/solid/`  | `@brain.three.js/solid`   | Solid bindings — `createBrainPlot` + `BrainPlot` component.                |
| `packages/libs/typescript/vue/`    | `@brain.three.js/vue`     | Vue bindings — `useBrainPlot` composable + `BrainPlot` component.          |
| `packages/libs/typescript/svelte/` | `@brain.three.js/svelte`  | Svelte bindings — `createBrainPlot` stores + `BrainPlot` component.        |
| `packages/libs/python/`            | `brainthree`              | Dependency-free Python GLB model loader with packaged atlas assets.        |
| `packages/landing/`                | `@brain.three.js/landing` | Next.js static-export site showcasing the libraries (`/gallery`, `/docs`). |

## Models

`packages/models/atlases/brainthree20.glb` is generated deterministically in
Blender:

```bash
pnpm models:generate   # Blender export + automatic library asset copies
pnpm models:test       # dependency-free structural/geometric validation
```

Successful generation copies the GLB to both
`packages/libs/typescript/core/assets/models/` and
`packages/libs/python/src/brainthree/assets/models/`.

The GLB uses standard metre-scale glTF coordinates and records
`suggestedNeuroimagingScale: 1000` in its metadata. TypeScript and Python
consumers convert to millimetre-scale neuroimaging coordinates when loading.

Python usage:

```python
from brainthree import load_brainthree20

atlas = load_brainthree20()
print(atlas.region_names)
print(atlas.hemispheres['L'].vertex_count)
```

Python rendering examples are in [`examples/python`](examples/python/).

## Commands

```bash
pnpm install
pnpm --filter @brain.three.js/landing dev   # site on :3000
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Focused validation:

```bash
pnpm models:test
pnpm python:test
pnpm --filter @brain.three.js/core typecheck
pnpm --filter @brain.three.js/core test
pnpm --filter @brain.three.js/landing build
```

## Contributing

Conventions: pnpm workspace + Turborepo, Conventional Commits (Husky +
commitlint), strict TypeScript, Node `26.15.1`, pnpm `12.31.0`, plus uv and
Blender for atlas regeneration.

- `packages/models/` is the source of truth for atlas geometry and metadata.
- `packages/libs/typescript/core/assets/models/` and
  `packages/libs/python/src/brainthree/assets/models/` are copied by model
  generation — do not hand-edit.
- Framework bindings stay headless; visual styling belongs to the consumer.
- Keep TypeScript and Python GLB readers independent of heavyweight
  parser/runtime dependencies unless there is a strong reason.

## Provenance and caveats

brainthree20 is procedural and stylized. It is useful for renderer development
and visual demos, but it is **not anatomically validated**. Do not use it for
clinical inference, scientific anatomical claims, individual-subject analysis,
or spatially precise neuroimaging interpretation.

The historical yabplot-compatible implementation, converted atlas assets,
validation fixtures, and product notes are archived separately in
`drive/projects/yablot.js`. They are not part of the active runtime or release
surface.

## License

MIT — see [LICENSE](LICENSE). Copyright is shared with **Toomas Erik Anijärv**
because some inherited low-level rendering code retains yabplot-derived
heritage. The current atlas geometry and project direction are independent
original work.
