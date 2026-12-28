# brain.three.js — latest build

![brain.three.js — multimodal Three.js brain visualization](assets/branding/png/og.png)

Reference-derived browser visualizations of one detailed multimodal whole-brain
GLB, rendered with three.js. The active library centers on `plotBrain`,
anatomical-system selection, structure-wise scalar data, and EEG/MEG/fMRI/fNIRS
overlays. Python utilities can load the same packaged `brain.glb` artifact
without runtime dependencies.

### Download

| Package          | Asset                                                 |
| ---------------- | ----------------------------------------------------- |
| Core (tarball)   | `brain.three.js-core-0.0.1.tgz`                       |
| React (tarball)  | `brain.three.js-react-0.0.1.tgz`                      |
| Solid (tarball)  | `brain.three.js-solid-0.0.1.tgz`                      |
| Vue (tarball)    | `brain.three.js-vue-0.0.1.tgz`                        |
| Svelte (tarball) | `brain.three.js-svelte-0.0.1.tgz`                     |
| Live demo        | <https://hieudoanm.github.io/brain.three.js/>         |
| Documentation    | <https://hieudoanm.github.io/brain.three.js/docs/>    |
| Gallery          | <https://hieudoanm.github.io/brain.three.js/gallery/> |

Or install the tarballs directly:

```json
{
  "dependencies": {
    "@brain.three.js/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-core-0.0.1.tgz",
    "@brain.three.js/react": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-react-0.0.1.tgz",
    "@brain.three.js/solid": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-solid-0.0.1.tgz",
    "@brain.three.js/vue": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-vue-0.0.1.tgz",
    "@brain.three.js/svelte": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/brain.three.js-svelte-0.0.1.tgz"
  }
}
```

`@brain.three.js/core` alone is enough without framework bindings. `three` is a
peer dependency and should be installed by the application.

### Quick start

Copy `node_modules/@brain.three.js/core/assets/models/brain.glb` into your
application's static assets as `brain-assets/models/brain.glb`, then:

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
  },
  cmap: 'coolwarm',
});

await handle.update({
  showScaffold: true,
  eeg: {
    electrodes: [
      { name: 'Cz', position: [0, 0, 103], value: 1.6 },
      { name: 'C3', position: [-55, -5, 82], value: -1.1 },
    ],
  },
});
await handle.toPNG(); // PNG data URL
handle.dispose();
```

The core tarball ships `dist/` plus `assets/models/brain.glb`. Serve the GLB as
`models/brain.glb` under one static base URL and pass `{ assets: { baseUrl } }`
— see the
[assets guide](https://hieudoanm.github.io/brain.three.js/docs/guides/assets/).

### Attribution and caveat

Package code is MIT licensed. The anatomical geometry is a CC-BY-4.0 modified
derivative of Human Reference Atlas brain models by Kristen Browne and Heidi
Schlehlein; see `DATA_LICENSES.md` in the core package for complete attribution
and modification notes. Preserve that attribution when redistributing the GLB or
derived visualizations.

The atlas is reference-derived but not validated for clinical inference,
individual-subject analysis, surgical planning, or spatially precise scientific
claims. EEG/MEG/fMRI/fNIRS coordinates are user-supplied and must be
coregistered into atlas-centered anatomical RAS millimetres.
