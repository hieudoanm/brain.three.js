# brain.three.js

[![CI / Node](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-node.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-node.yaml?branch=master)
[![CI / Landing](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-landing.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci-landing.yaml?branch=master)
[![Code license: MIT](https://img.shields.io/badge/code%20license-MIT-blue.svg)](LICENSE)

![brain.three.js — multimodal Three.js brain visualization](assets/branding/png/og.png)

Interactive reference-derived 3D brain visualization for the web, built around
one detailed multimodal `brain.glb` and rendered with three.js. The active API
supports anatomical-system selection, structure-wise scalar data, and
EEG/MEG/fMRI/fNIRS and connectome overlays in anatomical coordinates.

**Live demo:** <https://hieudoanm.github.io/brain.three.js/> · **Gallery:**
<https://hieudoanm.github.io/brain.three.js/gallery/>

Topics: `brain`, `visualization`, `threejs`, `webgl`, `typescript`, `python`,
`gltf`, `eeg`, `meg`, `fmri`, `fnirs`, `connectome`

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

- **One detailed GLB atlas** — 283 anatomical structure meshes plus a scalp
  visualization scaffold, with labels, colors, ontology metadata, provenance,
  and multimodal metadata embedded in `brain.glb`.
- **Reference-derived anatomy** — sex-averaged Human Reference Atlas Allen brain
  structures covering cortex, subcortex, thalamus, cerebellum, brainstem, white
  matter, ventricles, and the optic chiasm.
- **`plotBrain`** — categorical anatomy or continuous structure-wise data with
  orthographic multi-view layouts, material styles, anatomical filtering,
  colorbars, and exact-size `toPNG()` export.
- **Multimodal overlays** — EEG electrodes, MEG sensors and orientations, fMRI
  sample points, fNIRS optodes/channels, and weighted connectome networks in
  anatomical RAS millimetres.
- **Dependency-free GLB parsing** — both TypeScript and Python read the same GLB
  artifact without heavyweight glTF dependencies.
- **Framework bindings** — `@brain.three.js/react`, `@brain.three.js/solid`,
  `@brain.three.js/vue` and `@brain.three.js/svelte`, each with a
  hook/composable plus an unstyled `BrainPlot` component.
- **Live showcase** — the landing site renders anatomy and multimodal workflows
  in the browser, with per-plot PNG download.

## Gallery

|                    Detailed anatomy                     |                        EEG                         |                     MEG                      |
| :-----------------------------------------------------: | :------------------------------------------------: | :------------------------------------------: |
| ![detailed brain atlas](assets/plots/brain-preview.png) | ![EEG electrodes](assets/plots/eeg-electrodes.png) | ![MEG sensors](assets/plots/meg-sensors.png) |

|                     fMRI                     |                       fNIRS                        |                         Connectome                         |
| :------------------------------------------: | :------------------------------------------------: | :--------------------------------------------------------: |
| ![fMRI points](assets/plots/fmri-points.png) | ![fNIRS channels](assets/plots/fnirs-channels.png) | ![connectome network](assets/plots/connectome-network.png) |

The Python gallery images above are deliberately lightweight software-rendered
examples; the web gallery uses the full three.js surface renderer.

## Get Started

Install the release tarball (see [RELEASE.md](RELEASE.md) for the permanent
URLs):

```json
{
  "dependencies": {
    "@brain.three.js/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-core-0.0.1.tgz",
    "three": "^0.188.0"
  }
}
```

Copy the packaged GLB into your application's static assets first (for example,
`public/brain-assets/models/brain.glb`), then pass its parent base URL:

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
  vminmax: [-2, 2],
});

const png = await handle.toPNG();
handle.dispose();
```

Omit `data` for a categorical anatomy view. React, Solid, Vue and Svelte
consumers can install the matching bindings package and mount
`<BrainPlot kind="brain" options={…} />` — see each package README.

The GLB is served as a static asset. Expose it as `models/brain.glb` below the
directory passed in `assets.baseUrl`; the landing site's sync script does this
automatically. See `packages/libs/typescript/core/README.md` and the hosted docs
for details.

### Multimodal coordinates

Overlay positions are anatomical RAS millimetres: `x` right-positive, `y`
anterior-positive, `z` superior-positive. The coordinate origin is the atlas's
anatomical bounding-box midpoint — a visualization origin, not an MNI/template,
scanner, or anterior-commissure origin. The atlas does not invent
acquisition-specific sensor positions; coregister experimental EEG/MEG/fNIRS
coordinates and fMRI samples externally.

```ts
await plotBrain(container, {
  assets,
  systems: ['cortical'],
  showScaffold: true,
  eeg: {
    electrodes: [
      { name: 'Cz', position: [0, 0, 103], value: 1.6 },
      { name: 'C3', position: [-55, -5, 82], value: -1.1 },
      { name: 'C4', position: [55, -5, 82], value: 0.7 },
    ],
  },
});
```

## Packages

| Path                               | Package                   | Purpose                                                                    |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| `packages/models/`                 | `brainthree-models`       | Python/uv-only GLB atlas generation, validation, and distribution.         |
| `packages/libs/typescript/core/`   | `@brain.three.js/core`    | Core browser renderer and dependency-free TypeScript GLB atlas loader.     |
| `packages/libs/typescript/react/`  | `@brain.three.js/react`   | React bindings — `useBrainPlot` hook + `BrainPlot` component.              |
| `packages/libs/typescript/solid/`  | `@brain.three.js/solid`   | Solid bindings — `createBrainPlot` + `BrainPlot` component.                |
| `packages/libs/typescript/vue/`    | `@brain.three.js/vue`     | Vue bindings — `useBrainPlot` composable + `BrainPlot` component.          |
| `packages/libs/typescript/svelte/` | `@brain.three.js/svelte`  | Svelte bindings — `createBrainPlot` stores + `BrainPlot` component.        |
| `packages/libs/python/`            | `brainthree`              | Dependency-free Python GLB model loader with packaged atlas assets.        |
| `packages/landing/`                | `@brain.three.js/landing` | Next.js static-export site showcasing the libraries (`/gallery`, `/docs`). |

## Models

`packages/models/atlases/brain.glb` is generated deterministically from pinned,
hash-verified Human Reference Atlas inputs:

```bash
pnpm models:generate   # generation + validation + automatic library copies
pnpm models:test       # dependency-free structural/geometric validation
```

Successful generation copies exactly one GLB to both
`packages/libs/typescript/core/assets/models/` and
`packages/libs/python/src/brainthree/assets/models/`.

Python usage:

```python
from brainthree import load_brain

atlas = load_brain()
print(len(atlas.structures))
print(atlas.structures_by_name['L_precentral_gyrus'].vertex_count)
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
Blender for atlas regeneration/preview rendering.

- `packages/models/` is the source of truth for atlas geometry and metadata.
- `packages/libs/typescript/core/assets/models/` and
  `packages/libs/python/src/brainthree/assets/models/` are copied by model
  generation — do not hand-edit.
- Framework bindings stay headless; visual styling belongs to the consumer.
- Keep TypeScript and Python GLB readers independent of heavyweight
  parser/runtime dependencies unless there is a strong reason.

## Provenance and caveats

`brain.glb` is derived from the CC-BY-4.0 Human Reference Atlas male and female
Allen brain models by Kristen Browne and Heidi Schlehlein. See
[`packages/libs/typescript/core/DATA_LICENSES.md`](packages/libs/typescript/core/DATA_LICENSES.md)
for complete attribution, DOI, source-hash, license, and modification details.

The atlas is useful for visualization development, but it is **not validated for
clinical inference, scientific anatomical claims, individual-subject analysis,
surgical planning, or spatially precise neuroimaging interpretation**. The scalp
scaffold is an ellipsoidal visualization aid, not a measured head or skull
model.

The historical yabplot-compatible implementation is archived separately in
`drive/projects/yablot.js`. It is not part of the active runtime or release
surface.

## License

Package code is MIT licensed — see [LICENSE](LICENSE). Copyright is shared with
**Toomas Erik Anijärv** because some inherited low-level rendering code retains
yabplot-derived heritage.

Bundled anatomical geometry is separately licensed CC BY 4.0 as described in
[`DATA_LICENSES.md`](packages/libs/typescript/core/DATA_LICENSES.md). Preserve
the HuBMAP/Human Reference Atlas attribution when redistributing the GLB or
derived visualizations.
