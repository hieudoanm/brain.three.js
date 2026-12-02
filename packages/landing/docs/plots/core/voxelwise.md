`plotVoxelwise` renders a NIfTI volume as nested isosurfaces — the classic "glass brain" activation map. Extraction (blur → threshold → marching tetrahedra → affine → smoothing) runs in a Web Worker.

```ts
import { plotVoxelwise } from '@brain.three.js/core';

const handle = await plotVoxelwise(container, {
  nii, // NiftiSource: URL | ArrayBuffer | Uint8Array | Blob
  threshold: '85%', // float or 'NN%' percentile of |nonzero| voxels
  nLevels: 12, // shells per sign (positive + negative)
  cmap: 'coolwarm',
  vminmax: [null, null], // auto: symmetric ±p99 when negatives exist
  blurSigma: 1, // gaussian blur in voxels before contouring
  smoothI: 0, // Laplacian iterations, pre-affine (voxel space)
  smoothF: 3, // Laplacian iterations, post-affine (world space)
  ignoreBmesh: true, // true = X-ray (data over brain); false = brain occludes
  bmesh: 'midthickness',
  bmeshAlpha: 0.15,
  style: 'default',
  zoom: 0.9,
  assets,
});
```

## Threshold

- `'NN%'` — percentile of the absolute nonzero voxel values (numpy-linear interpolation), e.g. `'85%'` keeps the top 15 %.
- `number` — absolute intensity cutoff.
- `null`/`0` — auto threshold.

Levels are endpoint-inclusive linspaces from the threshold out to `vmin`/`vmax`, one shell per level — positive values get positive shells, negative get negative shells, drawn nested inside each other.

## Visibility model

Nested shells can't rely on the depth buffer (they're nested, not intersecting), so they render with the painter's algorithm: outer→inner `renderOrder`, `depthTest`/`depthWrite` off. `ignoreBmesh` controls whether the context brain draws in front of or behind the shells — `false` gives an "occluded" look where cortex hides deep activations.

## Contour-map outlines

For `flat`/`toon`/`sketch` styles, `outline: true` draws thin tubes at every `nLevels // 5`-th level (plus the outermost) — a topographic-map effect on each shell.

## Options

All [shared options](/docs/reference/options/) apply. Voxelwise-specific options are listed above; `bmeshStyle: 'glass'` gives a clear context brain.

## Examples

```ts
// quick stat map
await plotVoxelwise(el, {
  nii: '/data/tmap.nii.gz',
  threshold: '90%',
  nLevels: 12,
  cmap: 'warm',
  assets,
});

// blurred + smoothed, occluded by cortex
await plotVoxelwise(el, {
  nii: buf,
  threshold: 2.5,
  blurSigma: 2,
  smoothI: 5,
  smoothF: 10,
  ignoreBmesh: false,
  bmeshAlpha: 0.3,
  style: 'flat',
  outline: true,
  assets,
});
```

## Performance

Extraction is single-pass marching tetrahedra in the worker — a 166×202×154 volume takes ~4 s and yields ~13 shells / ~2.5 M triangles. `blurSigma` and smoothing dominate the cost; keep `nLevels` modest for interactive use.
