`plotVertexwise` renders per-vertex scalar data on the two cortical hemispheres — the target for statistical maps projected from a volume (see [projectVol2Surf](/docs/guides/volumes/)) or any custom surface sampling.

```ts
import { plotVertexwise } from '@brain.three.js/core';

const handle = await plotVertexwise(container, {
  lh: {
    positions: Float32Array, // xyz triples
    faces: Uint32Array, // triangle indices
    scalars: { Data: Float32Array }, // or a flat array (= 'Data')
  },
  rh: { positions, faces, scalars },
  scalars: 'Data', // which scalar array to paint (default 'Data')
  lut: null, // 'auto' | colour list → categorical mode
  cmap: 'coolwarm',
  vminmax: [-2, 2],
  style: 'matte',
  zoom: 0.9,
  assets,
});
```

## VertexMesh

```ts
interface VertexMesh {
  positions: ArrayLike<number>; // xyz triples, any length
  faces: ArrayLike<number>; // triangle vertex indices (< nVertices)
  scalars?: Record<string, ArrayLike<number>> | ArrayLike<number>;
}
```

`scalars` may be a dict of named arrays (pick one with `scalars: 'name'`) or a single flat array treated as `'Data'`. Arrays may contain `NaN` — those vertices render as `nanColor`.

## Continuous vs categorical

- **Continuous** (default): `scalars` names a float array → `cmap`/`vminmax` colormap.
- **Categorical**: `lut: 'auto'` generates distinct colours per integer label, or pass `lut: ['#ff0000', '#00ff00', …]` indexed by label value.

## Options

All [shared options](/docs/reference/options/) apply. Vertexwise-specific:

| Option         | Type                 | Default   | Notes                      |
| -------------- | -------------------- | --------- | -------------------------- |
| `lh`, `rh`     | VertexMesh           | required  | per-hemisphere meshes      |
| `scalars`      | string               | `'Data'`  | scalar array name          |
| `lut`          | `'auto'` \| colour[] | `null`    | categorical lookup table   |
| `procVertices` | `'sharp' \| 'blur'`  | `'sharp'` | smooth vertex values first |
| `nanColor`     | color                | white     | unmapped/NaN vertices      |

## Typical pipeline

```ts
// 1. NIfTI volume → per-vertex values on midthickness
const proj = await projectVol2Surf(nii, { bmesh: 'midthickness', assets });

// 2. bmesh geometry + projected scalars → VertexMesh per hemisphere
const surf = await loadBmeshSurfaces('midthickness', assets);
const lh = {
  positions: surf.L.positions,
  faces: surf.L.faces,
  scalars: { Data: proj.lh },
};
const rh = {
  positions: surf.R.positions,
  faces: surf.R.faces,
  scalars: { Data: proj.rh },
};

// 3. plot
await plotVertexwise(el, {
  lh,
  rh,
  cmap: 'coolwarm',
  style: 'sculpted',
  assets,
});
```

`maskMedialWall` in `projectVol2Surf` writes `NaN` on the medial wall so those vertices take `nanColor` — matching the Python behaviour.
