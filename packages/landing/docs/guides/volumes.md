Three functions consume volumetric data: `projectVol2Surf`,
`projectVol2Tract`/`projectVol2TractAtlas` (projections), and `plotVoxelwise`
(direct volume rendering). All accept the same `NiftiSource`.

## NIfTI input

`NiftiSource` is `ArrayBuffer | Uint8Array | Blob | string`:

```ts
// URL — fetched for you
plotVoxelwise(el, { nii: '/data/statmap.nii.gz' });

// bytes — .nii or .nii.gz (gzip is decompressed automatically)
const buf = await (await fetch('/data/statmap.nii.gz')).arrayBuffer();
plotVoxelwise(el, { nii: buf });

// parsed volume — pass a NiftiVolume.data + affine via the low-level API
```

The parser (`parseNifti`) handles NIfTI-1 `.nii`/`.nii.gz` with qform/sform
affines and datatype scaling — typical statistical maps from FSL/SPM/nibabel.

## Web Workers

Sampling and marching-cubes extraction run off the main thread:

- `sampleVolumeAtPoints` — trilinear/nearest sampling at arbitrary world-space
  points (used by both projections)
- `extractVoxelwise` — gaussian blur, percentile thresholding, isosurface
  extraction, affine transform, optional smoothing

Workers are spawned lazily on first use and cached. Their chunk files
(`vol.worker-*.js`, `voxel.worker-*.js`) resolve against `assets.baseUrl` — see
[Installation](/docs/guides/installation/#web-workers).

## projectVol2Surf — volume → cortical surface

Samples the volume at every vertex of a bmesh and returns per-hemisphere value
arrays aligned with `loadBmeshSurfaces` output — feed straight into
`plotVertexwise`:

```ts
import {
  projectVol2Surf,
  loadBmeshSurfaces,
  plotVertexwise,
} from '@yabplot/core';

const proj = await projectVol2Surf(nii, {
  bmesh: 'midthickness', // default
  maskMedialWall: true, // NaN on medial wall (nomedialwall label)
  interpolation: 'linear', // or 'nearest'
  assets,
});

const surf = await loadBmeshSurfaces('midthickness', assets);
const toMesh = (s, vals) => ({
  positions: s.positions,
  faces: s.faces,
  scalars: { Data: vals },
});

await plotVertexwise(el, {
  lh: toMesh(surf.L, proj.lh),
  rh: toMesh(surf.R, proj.rh),
  scalars: 'Data',
  cmap: 'coolwarm',
  assets,
});
```

`proj.affine` is the voxel→world affine of the source volume.

## projectVol2Tract / projectVol2TractAtlas — volume → tractograms

```ts
// single tract (TractData, { points } or a flat xyz Float32Array)
const values = await projectVol2Tract(nii, tract.points, {
  interpolation: 'linear',
});

// whole atlas → name → values dict ready for plotTracts `data`
const data = await projectVol2TractAtlas(nii, 'xtract_tiny', { assets });
await plotTracts(el, { atlas: 'xtract_tiny', data, cmap: 'viridis', assets });
```

## plotVoxelwise — volume → nested isosurfaces

`plotVoxelwise` does the whole pipeline internally (parse → worker extraction →
render). See [plotVoxelwise](/docs/plots/core/voxelwise/) for options like
`threshold: 'NN%'`, `nLevels`, `blurSigma` and `smoothI`/`smoothF`.

## Performance notes

- Sampling is O(points) in the worker; a full bmesh (~65k vertices/hemisphere)
  takes well under a second.
- Voxelwise extraction cost scales with volume size — a 91×109×91 volume
  produces ~13 shells / ~2.5 M triangles in a few seconds.
- Worker results are cached per job, not per volume — re-plotting the same
  figure re-extracts. Keep `PlotHandle`s alive and use `handle.update()` instead
  of re-calling the plot function.
