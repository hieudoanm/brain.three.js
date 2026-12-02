import type { Adjacency } from './adjacency';

/**
 * Ports of the smoothing / dilation helpers in yabplot/mesh.py.
 * All operate on Float64Array/Float32Array vertex data with NaN semantics
 * identical to the NumPy originals.
 */

const NAN = Number.NaN;

/** get_smooth_mask: blur a binary-ish mask over the mesh surface. */
export function getSmoothMask(
  adj: Adjacency,
  data: Float64Array,
  iterations = 4
): Float64Array {
  const { indptr, indices, degree } = adj;
  const n = data.length;
  const mask = Float64Array.from(data);
  for (let it = 0; it < iterations; it++) {
    const next = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let p = indptr[i]!; p < indptr[i + 1]!; p++)
        sum += mask[indices[p]!]!;
      next[i] = (mask[i]! + sum / degree[i]!) / 2;
    }
    mask.set(next);
  }
  return mask;
}

/**
 * apply_internal_blur: smooth data only on vertices that sit on borders
 * between differing regions. `b_verts` are the border vertices.
 */
export function applyInternalBlur(
  adj: Adjacency,
  dataIn: Float64Array,
  borderVerts: Uint32Array,
  iterations = 1,
  weight = 0.2
): Float64Array {
  const { indptr, indices, degree } = adj;
  const n = dataIn.length;
  const data = Float64Array.from(dataIn);

  const valid = new Uint8Array(n);
  for (let i = 0; i < n; i++) valid[i] = Number.isNaN(data[i]) ? 0 : 1;

  // v_counts = adj . valid  (number of valid neighbours)
  const vCounts = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let p = indptr[i]!; p < indptr[i + 1]!; p++) s += valid[indices[p]!]!;
    vCounts[i] = s === 0 ? 1 : s;
  }

  for (let it = 0; it < iterations; it++) {
    const temp = new Float64Array(n);
    for (let i = 0; i < n; i++) temp[i] = Number.isNaN(data[i]) ? 0 : data[i]!;

    // n_mean = adj . temp / v_counts  (only needed at border verts, but
    // computing for all is simpler; border verts are a small subset)
    for (const v of borderVerts) {
      let s = 0;
      for (let p = indptr[v]!; p < indptr[v + 1]!; p++) s += temp[indices[p]!]!;
      const mean = s / vCounts[v]!;
      data[v] = (1 - weight) * data[v]! + weight * mean;
    }
  }
  return data;
}

/**
 * Find vertices lying on borders between regions with different values.
 * Mirrors the `diff` computation in apply_internal_blur.
 */
export function findBorderVertices(
  adj: Adjacency,
  data: Float64Array,
  edges: Uint32Array
): Uint32Array {
  const n = data.length;
  const isBorder = new Uint8Array(n);
  const valid = (i: number) => !Number.isNaN(data[i]);
  for (let e = 0; e < edges.length; e += 2) {
    const a = edges[e]!;
    const b = edges[e + 1]!;
    if (valid(a) && valid(b) && Math.abs(data[a]! - data[b]!) > 1e-5) {
      isBorder[a] = 1;
      isBorder[b] = 1;
    }
  }
  let count = 0;
  for (let i = 0; i < n; i++) count += isBorder[i]!;
  const out = new Uint32Array(count);
  let k = 0;
  for (let i = 0; i < n; i++) if (isBorder[i]) out[k++] = i;
  return out;
}

/** apply_dilation: push values into NaN space. */
export function applyDilation(
  adj: Adjacency,
  dataIn: Float64Array,
  iterations = 4
): Float64Array {
  const { indptr, indices } = adj;
  const n = dataIn.length;
  const data = Float64Array.from(dataIn);

  for (let it = 0; it < iterations; it++) {
    // gather updates first (Jacobi-style, matching numpy semantics where
    // data_out is updated in place — numpy updates are actually sequential
    // in-place over the boolean mask; we replicate by writing into a copy
    // of the *current* iteration's values, which matches since numpy reads
    // data_out[u_mask] after computing from the same array — see note below)
    const nanMask = new Uint8Array(n);
    const vCounts = new Float64Array(n);
    const sNeighbors = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      nanMask[i] = Number.isNaN(data[i]) ? 1 : 0;
      let cnt = 0;
      let sum = 0;
      for (let p = indptr[i]!; p < indptr[i + 1]!; p++) {
        const j = indices[p]!;
        if (!Number.isNaN(data[j]!)) {
          cnt++;
          sum += data[j]!;
        }
      }
      vCounts[i] = cnt;
      sNeighbors[i] = sum;
    }
    for (let i = 0; i < n; i++) {
      if (nanMask[i] && vCounts[i]! > 0) {
        data[i] = sNeighbors[i]! / vCounts[i]!;
      }
    }
  }
  return data;
}

/**
 * get_smooth_masks_vectorized: smooth an (nVertices x nMasks) matrix.
 * `masks` is row-major Float32Array/Float64Array of length n * k.
 * Returns a new matrix of the same shape.
 */
export function smoothMasksVectorized(
  adj: Adjacency,
  masksIn: Float64Array,
  nMasks: number,
  iterations = 4
): Float64Array {
  const { indptr, indices, degree } = adj;
  const n = masksIn.length / nMasks;
  let mask = Float64Array.from(masksIn);
  const next = new Float64Array(mask.length);

  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < n; i++) {
      const rowOff = i * nMasks;
      const invDeg = 1 / degree[i]!;
      for (let k = 0; k < nMasks; k++) {
        let sum = 0;
        for (let p = indptr[i]!; p < indptr[i + 1]!; p++) {
          sum += mask[indices[p]! * nMasks + k]!;
        }
        next[rowOff + k] = (mask[rowOff + k]! + sum * invDeg) / 2;
      }
    }
    mask.set(next);
  }
  return mask;
}
