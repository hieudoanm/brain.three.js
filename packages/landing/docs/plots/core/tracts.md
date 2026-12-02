`plotTracts` renders streamline tractograms — bundles of streamlines drawn as camera-facing wide lines with per-vertex colours.

```ts
import { plotTracts } from '@brain.three.js/core';

const handle = await plotTracts(container, {
  atlas: 'xtract_tiny', // tract atlas (default 'xtract_tiny', ~23 MB)
  data: perTractValues, // dict {tractName: scalar} or per-point arrays
  cmap: 'coolwarm',
  alpha: 0.9, // overall opacity
  nanAlpha: 0.15, // opacity of tracts with no data
  orientationColoring: false, // true = colour by |tangent| direction (RGB)
  tractKwargs: { lineWidth: 1.5 }, // line width in px
  style: 'default',
  bmesh: 'midthickness', // context brain
  zoom: 0.9,
  assets,
});
```

## Data forms

| Form                       | Result                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `null` / omitted           | Categorical — deterministic distinct colours per tract (`generateDistinctColors`, seed 42) |
| `Record<string, number>`   | One scalar per tract → `cmap` colormap                                                     |
| `Record<string, number[]>` | Per-point values along each streamline → vertex-coloured lines                             |
| array                      | Values in atlas region order                                                               |

Names come from `getAtlasRegions('xtract_tiny', 'tracts', assets)` — e.g. `AC`, `AF_L`, `CC_1`, `CST_R`, …

## Orientation colouring

`orientationColoring: true` ignores `data` and paints each segment by its tangent direction — red/green/blue encoding |x|/|y|/|z|, the standard DSI-studio convention.

## Tract atlases

| Atlas                                    | Size          | Notes                                                                                 |
| ---------------------------------------- | ------------- | ------------------------------------------------------------------------------------- |
| `xtract_tiny`                            | ~23 MB        | **bundled** — 37 bundles, the default                                                 |
| `xtract_small/medium/large`, `hcp1065_*` | ~1.3 GB total | **not bundled** — need `assets-extra/` (see [Assets & atlases](/docs/guides/assets/)) |

## Options

All [shared options](/docs/reference/options/) apply. Tract-specific:

| Option                                               | Type                | Default          | Notes                              |
| ---------------------------------------------------- | ------------------- | ---------------- | ---------------------------------- |
| `data`                                               | dict / array / null | `null`           | see above                          |
| `atlas`                                              | string              | `'xtract_tiny'`  | tract atlas name                   |
| `alpha`                                              | number              | `1.0`            | overall line opacity               |
| `nanAlpha`                                           | number              | —                | opacity of unmapped tracts         |
| `orientationColoring`                                | boolean             | `false`          | colour by tangent direction        |
| `tractKwargs.lineWidth`                              | px                  | `1.2`            | wide-line width                    |
| `bmesh` / `bmeshAlpha` / `bmeshColor` / `bmeshStyle` | —                   | `'midthickness'` | context brain (supports `'glass'`) |

`outline` is accepted but currently ignored for tracts (it only affects flat/toon/sketch styles on surface plots).

## Volume → tract data

To colour tracts by a statistic from a NIfTI volume, project first:

```ts
import { projectVol2TractAtlas, plotTracts } from '@brain.three.js/core';

const data = await projectVol2TractAtlas(nii, 'xtract_tiny', { assets });
// → { AC: Float32Array(per-point), AF_L: …, … }

await plotTracts(el, { atlas: 'xtract_tiny', data, cmap: 'coolwarm', assets });
```

## Examples

```ts
// orientation colouring — no data needed
await plotTracts(el, {
  atlas: 'xtract_tiny',
  orientationColoring: true,
  alpha: 0.8,
  views: ['left_lateral', 'right_lateral', 'superior'],
  assets,
});

// FA-like scalar per bundle
await plotTracts(el, {
  atlas: 'xtract_tiny',
  data: { AC: 0.7, AF_L: 0.4, CST_R: 0.9 /* … */ },
  cmap: 'viridis',
  bmeshStyle: 'glass',
  assets,
});
```
