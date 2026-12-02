`plotConnectome` draws a structural/functional connectome: one node per atlas
region positioned at its cortical centroid (or subcortical mesh centroid), edges
weighted by a connectivity matrix.

```ts
import { plotConnectome } from 'brain.three.js';

const handle = await plotConnectome(container, {
  matrix, // n×n — nested arrays or flat row-major
  atlas: 'aparc', // 'aparc' (cortical) or 'aseg' (subcortical) etc.
  nodeColor: 'strength', // 'atlas' | 'strength' | colormap | colours
  nodeSize: 'strength', // 'strength' | number | per-node values | dict
  edgeThreshold: '95%', // float or 'NN%' percentile of |weights|
  edgeThickness: 'weight', // 'weight' scales radius by strength | constant px
  edgeCmap: 'viridis',
  edgeAlpha: 0.6,
  edgeCurve: 0.1, // bezier bow; 0 = straight lines
  directed: false,
  style: 'default',
  zoom: 0.9,
  assets,
});
```

## The matrix

`matrix` is `n × n` where `n` = number of regions in `atlas` — get it from
`getAtlasRegions(atlas, 'cortical' | 'subcortical', assets)`. Diagonal is
ignored; the matrix should be symmetric for undirected plots.

```ts
const names = await getAtlasRegions('aparc', 'cortical', assets);
const n = names.length;
const matrix = names.map((_, i) =>
  names.map((_, j) => (i === j ? 0 : connectivity[i][j]))
);
```

Pass `matrix: null` (or omit) for a **nodes-only** parcellation view.

## Nodes & edges

- **Centroids** — cortical regions use the label-masked bmesh vertex mean;
  subcortical regions use the mesh centroid.
- `nodeColor`: `'atlas'` (region LUT colours), `'strength'` (sum of edge weights
  → colormap), a colormap name with `nodeCmap`/`nodeVminmax`, a single colour,
  per-region dict, or an array.
- `nodeSize`: `'strength'`, constant px, array, or dict.
- `edgeThreshold`: drops weak edges — `'95%'` keeps the top 5 % of
  |upper-triangle| weights; a float is an absolute cutoff.
- `edgeThickness`: `'weight'` scales tube radius by connection strength; a
  number is a constant radius.
- `edgeCurve`: quadratic-bezier bow in world units; `0` draws straight segments.

## Options

All [shared options](/docs/reference/options/) apply (`views`, `layout`, `size`,
`style`, `zoom`, `outline`, `assets`). Connectome-specific options are listed
above plus `bmeshType`/`bmeshAlpha`/`bmeshColor`/`bmeshStyle` for the context
surface.

## Examples

```ts
// sparse random connectome for demo purposes
const n = 70;
const matrix = Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) =>
    i === j ? 0 : Math.random() < 0.12 ? Math.random() * 2 - 0.5 : 0
  )
);
await plotConnectome(el, {
  matrix,
  atlas: 'aparc',
  nodeColor: 'strength',
  edgeCmap: 'viridis',
  edgeThreshold: '90%',
  assets,
});

// subcortical connectome, red constant edges
await plotConnectome(el, {
  matrix: subcorticalMatrix, // 14×14 for aseg
  atlas: 'aseg',
  nodeColor: 'atlas',
  nodeSize: 3,
  edgeThickness: 0.8,
  edgeColor: '#cc3333',
  edgeThreshold: 0,
  directed: true,
  assets,
});
```
