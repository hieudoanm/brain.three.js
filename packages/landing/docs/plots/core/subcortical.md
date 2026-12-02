`plotSubcortical` renders subcortical structure meshes — the deep gray matter that cortical surfaces can't show. Port of `yabplot.plot_subcortical`.

```ts
import { plotSubcortical } from '@brain.three.js/core';

const handle = await plotSubcortical(container, {
  atlas: 'aseg', // subcortical atlas (default 'aseg')
  data: {
    // dict {regionName: value} or array in atlas order
    'Left-Thalamus': 2.0,
    'Right-Thalamus': -1.0,
    'Left-Hippocampus': 0.5,
  },
  cmap: 'coolwarm',
  nanAlpha: 0.25, // opacity of regions with no data
  style: 'matte',
  bmesh: 'midthickness', // translucent context brain
  bmeshAlpha: 0.15,
  zoom: 0.9,
  assets,
});
```

## Data forms

Same `RegionData` contract as cortical plots: dict keyed by region name, array in atlas order, or `null`/omitted for **atlas-colour mode** — each region gets a deterministic colour (seeded, `atlasColorSeed`, default 42).

```ts
// atlas colours — no data needed
await plotSubcortical(el, { atlas: 'musus100', sharedHemisphereColors: true });
```

- `sharedHemisphereColors: true` — bilateral region pairs share one colour.
- `nanAlpha` — opacity for regions absent from `data` (0 hides them entirely).
- `nanColor` — tint for unmapped regions.

## Region naming

Names follow the upstream atlases (`Left-Thalamus`, `Right-Caudate`, … for `aseg`; `L_VTA`, `R_SNc`… for `musus100_tha`). Fetch the exact list:

```ts
const names = await getAtlasRegions('aseg', 'subcortical', assets);
// or load meshes + names directly:
const data = await loadSubcorticalAtlas('aseg', assets);
// data.regions: string[], data.meshes: Record<name, SurfaceData>
```

## Options

All [shared options](/docs/reference/options/) apply. Subcortical-specific:

| Option                   | Type                   | Default          | Notes                                                                   |
| ------------------------ | ---------------------- | ---------------- | ----------------------------------------------------------------------- |
| `data`                   | dict / array / null    | `null`           | atlas-colour mode when null                                             |
| `atlas`                  | string                 | `'aseg'`         | subcortical atlas name                                                  |
| `nanAlpha`               | number                 | `0.3`            | opacity of unmapped regions                                             |
| `atlasColorSeed`         | number                 | `42`             | colour shuffle seed (atlas mode)                                        |
| `sharedHemisphereColors` | boolean                | `false`          | mirror L/R colours                                                      |
| `bmesh`                  | string \| null         | `'midthickness'` | context brain surface                                                   |
| `bmeshStyle`             | `'default' \| 'glass'` | `'default'`      | context material                                                        |
| `plotRegionsSeparately`  | boolean                | `false`          | return per-region PNG dataURLs instead of drawing — `Promise<string[]>` |

## Per-region transparent exports

`plotRegionsSeparately: true` resolves to an array of PNG data URLs — one per region per view — for compositing figures externally:

```ts
const pngs = await plotSubcortical(el, {
  atlas: 'aseg',
  plotRegionsSeparately: true,
  assets,
});
```

## Examples

```ts
// biggest atlas — 84 regions, flat style
await plotSubcortical(el, {
  atlas: 'musus100',
  style: 'flat',
  bmeshAlpha: 0.1,
  views: ['left_lateral', 'right_lateral'],
  assets,
});

// glass context brain
await plotSubcortical(el, {
  atlas: 'aseg',
  data: thalamicValues,
  bmeshStyle: 'glass',
  style: 'glossy',
  assets,
});
```
