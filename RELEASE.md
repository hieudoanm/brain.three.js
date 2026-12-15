# brain.three.js — latest build

![brain.three.js — TypeScript port of yabplot](assets/branding/png/og.png)

Publication-quality 3D brain visualizations for the web — a TypeScript port
of [teanijarv/yabplot](https://github.com/teanijarv/yabplot) rendered with
three.js. Six plot functions (cortical, vertex-wise, subcortical,
connectome, tracts, voxelwise), 30 bundled atlases, Web Workers for volume
projection, PNG export.

### Download

| Package          | Asset                                                 |
| ---------------- | ----------------------------------------------------- |
| Core (tarball)   | `yabplot-core-0.0.1.tgz`                              |
| React (tarball)  | `yabplot-react-0.0.1.tgz`                             |
| Solid (tarball)  | `yabplot-solid-0.0.1.tgz`                             |
| Vue (tarball)    | `yabplot-vue-0.0.1.tgz`                               |
| Svelte (tarball) | `yabplot-svelte-0.0.1.tgz`                            |
| Live demo        | <https://hieudoanm.github.io/brain.three.js/>         |
| Documentation    | <https://hieudoanm.github.io/brain.three.js/docs/>    |
| Gallery          | <https://hieudoanm.github.io/brain.three.js/gallery/> |

Or install the tarball directly:

```json
{
  "dependencies": {
    "@yabplot/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-core-0.0.1.tgz",
    "@yabplot/react": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-react-0.0.1.tgz",
    "@yabplot/solid": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-solid-0.0.1.tgz",
    "@yabplot/vue": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-vue-0.0.1.tgz",
    "@yabplot/svelte": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-svelte-0.0.1.tgz"
  }
}
```

`@yabplot/react`/`@yabplot/solid`/`@yabplot/vue`/`@yabplot/svelte` depend on
`@yabplot/core@0.0.1` — install the tarballs from this release together
(shown above) and the package manager reuses the tarball copy;
`@yabplot/core` alone is enough without bindings.

### Quick start

```ts
import { plotCortical, getAtlasRegions } from '@yabplot/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8 },
  cmap: 'coolwarm'
});

await handle.update({ data: newData });
await handle.toPNG(); // PNG data URL
handle.dispose();
```

The tarball ships `dist/` + `assets/` (manifest, atlas bins, worker chunks).
Serve `assets/` (and `dist/assets/*.worker-*.js` for volume features) under
one base URL and pass `{ assets: { baseUrl } }` — see the
[docs](https://hieudoanm.github.io/brain.three.js/docs/guides/assets/).

### Documentation

- [README](https://github.com/hieudoanm/brain.three.js#readme)
- [Docs site](https://hieudoanm.github.io/brain.three.js/docs/)
- [API reference](https://hieudoanm.github.io/brain.three.js/docs/reference/api/)
