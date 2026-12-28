`plotCortical` renders a self-contained GLB cortical atlas. It can show the categorical parcellation itself or paint region-wise scalar data onto the embedded hemisphere surfaces.

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(container, {
  atlas: 'brainthree20',
  data: { L_sensorimotor: 1.2, R_sensorimotor: 0.8 },
  views: ['left_lateral', 'right_lateral'],
  style: 'sculpted',
  cmap: 'coolwarm',
  vminmax: [-2, 2],
  zoom: 0.9,
  assets,
});
```

## Data forms

| Form                     | Behaviour                                                      |
| ------------------------ | -------------------------------------------------------------- |
| `undefined` / `null`     | Categorical view — one colour per region from the embedded LUT |
| `Record<string, number>` | Dict keyed by region name; missing regions use `nanColor`      |
| `ArrayLike<number>`      | Values in atlas region order (`getAtlasRegions`)               |

Region names must match the atlas exactly. The brainthree20 order is ten left regions followed by their ten right counterparts, for example `L_frontal_pole`, `L_sensorimotor`, `R_frontal_pole`, and `R_sensorimotor`.

## Options

All [shared options](/docs/reference/options/) apply (`views`, `layout`, `size`, `style`, `zoom`, `outline`, `assets`). Cortical-specific:

| Option         | Type                        | Default          | Notes                                            |
| -------------- | --------------------------- | ---------------- | ------------------------------------------------ |
| `data`         | dict / array / null         | `null`           | see above                                        |
| `atlas`        | string                      | `'brainthree20'` | GLB cortical atlas name                          |
| `cmap`         | string                      | `'coolwarm'`     | `coolwarm`, `viridis`, `plasma`, `greys`, `gray` |
| `vminmax`      | `[lo, hi]`                  | auto             | color scale bounds; `null` entries auto          |
| `nanColor`     | color                       | white            | colour for unmapped regions                      |
| `procVertices` | `'sharp' \| 'blur' \| null` | `'sharp'`        | vertex-value processing before coloring          |
| `contours`     | bool / style / names / dict | `null`           | region boundary tubes — see below                |
| `style`        | StyleName                   | `'default'`      | material preset                                  |

## Contours

Region boundaries can be rendered as thin tubes hugging the surface:

```ts
// all regions, one style
contours: { color: 'black', line_width: 0.6, opacity: 0.8 }

// subset of regions
contours: ['L_sensorimotor', 'R_sensorimotor']

// per-region styles
contours: {
  L_sensorimotor: { color: 'red', line_width: 2 },
  R_sensorimotor: { color: 'white', line_width: 1.5 },
}
```

Style keys: `color`, `line_width` (millimetre diameter), `opacity`, `include_nan`, `lighting`.

## Styles

`default`, `matte`, `sculpted`, `glossy`, `flat`, `toon`, `soft`, and `sketch` are available. `flat`/`toon`/`sketch` enable silhouette outlines automatically; override with `outline: false` or a style dict `{ color, line_width, lighting }`.

## Examples

```ts
// plain parcellation, four views
await plotCortical(el, {
  atlas: 'brainthree20',
  views: ['left_lateral', 'superior', 'right_lateral', 'posterior'],
});

// continuous map with softened vertex values
await plotCortical(el, {
  atlas: 'brainthree20',
  data: regionValues,
  cmap: 'viridis',
  vminmax: [-3, 3],
  style: 'matte',
  procVertices: 'blur',
});

// publication-style flat render with contours
await plotCortical(el, {
  atlas: 'brainthree20',
  data: dmap,
  contours: true,
  outline: { color: 'black', line_width: 0.8 },
  style: 'flat',
});
```
