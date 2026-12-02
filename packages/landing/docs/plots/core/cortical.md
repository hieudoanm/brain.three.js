`plotCortical` paints data onto a cortical surface mesh — the workhorse for parcellations and surface statistics. Port of `yabplot.plot_cortical`.

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(container, {
  // data: dict {regionName: value} or array in atlas order;
  // omit/null for a categorical atlas view
  data: { L_precentral: 1.2, L_postcentral: -0.8 },
  atlas: 'aparc', // cortical parcellation (default 'aparc')
  bmesh: 'midthickness', // surface to paint: midthickness|inflated|pial|swm|very_inflated|white|null
  views: ['left_lateral', 'right_lateral'],
  style: 'sculpted',
  cmap: 'coolwarm',
  vminmax: [-2, 2],
  zoom: 0.9,
  assets,
});
```

## Data forms

| Form                     | Behaviour                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| `undefined` / `null`     | Categorical view — one colour per region from the atlas LUT                                              |
| `Record<string, number>` | Dict keyed by region name; unmapped regions → `nanColor`                                                 |
| `ArrayLike<number>`      | Values in atlas region order (`getAtlasRegions`)                                                         |
| partial dict             | Missing keys → `nanColor` at `nanAlpha` opacity (cortical uses opaque `nanColor`, see `nanColor` option) |

Region names must match the atlas exactly — call `getAtlasRegions('aparc', 'cortical', assets)` to list them.

## Options

All [shared options](/docs/reference/options/) apply (`views`, `layout`, `size`, `style`, `zoom`, `outline`, `assets`). Cortical-specific:

| Option         | Type                        | Default          | Notes                                   |
| -------------- | --------------------------- | ---------------- | --------------------------------------- |
| `data`         | dict / array / null         | `null`           | see above                               |
| `atlas`        | string                      | `'aparc'`        | cortical atlas name                     |
| `bmesh`        | string \| null              | `'midthickness'` | surface mesh                            |
| `cmap`         | string                      | `'coolwarm'`     | continuous colormap (data mode)         |
| `vminmax`      | `[lo, hi]`                  | auto             | color scale bounds; `null` entries auto |
| `nanColor`     | color                       | white            | colour for unmapped regions             |
| `procVertices` | `'sharp' \| 'blur' \| null` | `'sharp'`        | vertex-value smoothing before coloring  |
| `contours`     | bool / style / names / dict | `null`           | region boundary tubes — see below       |
| `style`        | StyleName                   | `'default'`      | material preset                         |

## Contours

Region boundaries rendered as thin tubes hugging the surface:

```ts
// all regions, one style
contours: { color: 'black', line_width: 0.6, opacity: 0.8 }

// subset of regions
contours: ['L_precentral', 'R_precentral']

// per-region styles — dict of {regionName: styleKwargs}
contours: {
  L_precentral: { color: 'red', line_width: 2 },
  include_nan: false,
}
```

Style kwargs: `color`, `line_width` (mm diameter), `opacity`, `include_nan`, `lighting`.

## Styles

`default`, `matte` (diffuse), `sculpted` (wrapped diffuse + silhouette), `glossy` (specular), `flat` (unlit + auto outline), `toon`, `soft`, `sketch` (stipple dots). `flat`/`toon`/`sketch` enable the silhouette `outline` automatically; override with `outline: false` or a style dict `{ color, line_width, lighting }`.

## Examples

```ts
// plain parcellation, four views
await plotCortical(el, {
  atlas: 'schaefer100',
  views: ['left_lateral', 'right_lateral', 'superior', 'posterior'],
});

// continuous map, medial walls hidden by nanColor
await plotCortical(el, {
  atlas: 'aparc',
  data: regionValues, // {name: float} or float[]
  cmap: 'RdBu_r',
  vminmax: [-3, 3],
  style: 'matte',
  bmesh: 'inflated',
  procVertices: 'blur',
});

// publication figure with contours
await plotCortical(el, {
  data: dmap,
  contours: true,
  outline: { color: 'black', line_width: 0.8 },
  style: 'flat',
});
```
