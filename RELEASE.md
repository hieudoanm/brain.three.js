# brain.three.js — latest build

![brain.three.js — independent Three.js brain atlases](assets/branding/png/og.png)

Independent browser visualizations for Blender-generated brain atlases, rendered
with three.js. The active library centers on `plotCortical` and the
self-contained `brainthree20.glb` cortical macro-atlas. Python utilities can
load the same packaged `brainthree20.glb` artifact without runtime dependencies.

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

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'brainthree20',
  data: { L_sensorimotor: 0.8, R_sensorimotor: 0.4 },
  cmap: 'coolwarm',
});

await handle.update({ data: newData });
await handle.toPNG(); // PNG data URL
handle.dispose();
```

The core tarball ships `dist/` plus `assets/models/brainthree20.glb`. Serve the
GLB as `models/brainthree20.glb` under one static base URL and pass
`{ assets: { baseUrl } }` — see the
[assets guide](https://hieudoanm.github.io/brain.three.js/docs/guides/assets/).

### Caveat

`brainthree20` is a procedural, stylized visualization atlas. It is not
anatomically validated and must not be used for clinical or scientific
anatomical claims.
