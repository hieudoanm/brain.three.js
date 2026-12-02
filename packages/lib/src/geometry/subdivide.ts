/**
 * Linear (1-to-4) mesh subdivision, equivalent to
 * pyvista `subdivide(n, subfilter='linear')` used by get_puzzle_pieces.
 *
 * Instead of carrying per-vertex attribute channels through the
 * subdivision (Python interpolates the k mask columns), every new vertex
 * records its barycentric source as a sparse combination of up to three
 * *original* vertex indices. Because linear subdivision is affine, the
 * mask value at any new vertex equals the same combination of the
 * original vertices' mask rows — we evaluate the argmax lazily at the
 * end. This keeps memory at ~O(V) instead of O(V*k).
 */

export interface SubdividedMesh {
  /** positions, length nVertices * 3 (Float64) */
  positions: Float64Array;
  /** triangle indices, length nFaces * 3 */
  faces: Uint32Array;
  /** sparse barycentric sources: 3 slots per vertex.
   *  srcIdx[v*3+s] = original vertex index or 0xFFFFFFFF if unused,
   *  srcW[v*3+s]   = weight (sums to 1). */
  srcIdx: Uint32Array;
  srcW: Float32Array;
}

const EMPTY = 0xffffffff;

interface Mesh {
  pos: Float64Array;
  faces: Uint32Array;
  srcIdx: Uint32Array;
  srcW: Float32Array;
}

function subdivideLevel(mesh: Mesh): Mesh {
  const { pos, faces, srcIdx, srcW } = mesh;
  const nV = pos.length / 3;
  const nF = faces.length / 3;

  const newPos: number[] = [];
  const newSrcIdx: number[] = [];
  const newSrcW: number[] = [];

  // copy originals
  for (let i = 0; i < nV * 3; i++) newPos.push(pos[i]!);
  for (let i = 0; i < nV * 3; i++) {
    newSrcIdx.push(srcIdx[i]!);
    newSrcW.push(srcW[i]!);
  }

  // edge -> midpoint vertex index. STRIDE must exceed the vertex count
  // of any single level (level-2 of a 32k mesh is ~0.5M, well under 4M).
  const edgeMid = new Map<number, number>();
  const nVerts = () => newPos.length / 3;
  const STRIDE = 1 << 22;
  const midOf = (a: number, b: number): number => {
    const key = a < b ? a * STRIDE + b : b * STRIDE + a;
    const hit = edgeMid.get(key);
    if (hit !== undefined) return hit;
    const idx = nVerts();
    edgeMid.set(key, idx);
    const pa = a * 3;
    const pb = b * 3;
    newPos.push(
      (pos[pa]! + pos[pb]!) / 2,
      (pos[pa + 1]! + pos[pb + 1]!) / 2,
      (pos[pa + 2]! + pos[pb + 2]!) / 2
    );
    // merge sources: 0.5 * srcA + 0.5 * srcB
    const outIdx = [EMPTY, EMPTY, EMPTY];
    const outW = [0, 0, 0];
    for (let s = 0; s < 3; s++) {
      for (const [base, scale] of [
        [a, 0.5],
        [b, 0.5],
      ] as const) {
        const si = srcIdx[base * 3 + s]!;
        const sw = srcW[base * 3 + s]!;
        if (si === EMPTY || sw === 0) continue;
        const w = sw * scale;
        let slot = outIdx.indexOf(si);
        if (slot === -1) {
          slot = outW.findIndex((x) => x === 0);
          if (slot === -1) slot = 2; // shouldn't happen (<=3 distinct)
          outIdx[slot] = si;
        }
        outW[slot]! += w;
      }
    }
    for (let s = 0; s < 3; s++) {
      newSrcIdx.push(outIdx[s]!);
      newSrcW.push(outW[s]!);
    }
    return idx;
  };

  const newFaces = new Uint32Array(nF * 12);
  let fp = 0;
  for (let t = 0; t < nF; t++) {
    const a = faces[t * 3]!;
    const b = faces[t * 3 + 1]!;
    const c = faces[t * 3 + 2]!;
    const ab = midOf(a, b);
    const bc = midOf(b, c);
    const ca = midOf(c, a);
    // 4 sub-triangles (same winding as parent)
    const tris = [
      [a, ab, ca],
      [ab, b, bc],
      [ca, bc, c],
      [ab, bc, ca],
    ];
    for (const tri of tris) {
      newFaces[fp++] = tri[0]!;
      newFaces[fp++] = tri[1]!;
      newFaces[fp++] = tri[2]!;
    }
  }

  return {
    pos: Float64Array.from(newPos),
    faces: newFaces,
    srcIdx: Uint32Array.from(newSrcIdx),
    srcW: Float32Array.from(newSrcW),
  };
}

/**
 * Subdivide a mesh `levels` times (each level = 4x faces).
 * Returns positions (Float64), faces (Uint32) and per-vertex sparse
 * sources into the ORIGINAL vertex array.
 */
export function subdivideLinear(
  positions: Float64Array | Float32Array,
  faces: Uint32Array,
  levels: number
): SubdividedMesh {
  const nV = positions.length / 3;
  let mesh: Mesh = {
    pos: Float64Array.from(positions),
    faces,
    srcIdx: new Uint32Array(nV * 3).fill(EMPTY),
    srcW: new Float32Array(nV * 3),
  };
  for (let i = 0; i < nV; i++) {
    mesh.srcIdx[i * 3] = i;
    mesh.srcW[i * 3] = 1;
  }
  for (let l = 0; l < levels; l++) mesh = subdivideLevel(mesh);
  return {
    positions: mesh.pos,
    faces: mesh.faces,
    srcIdx: mesh.srcIdx,
    srcW: mesh.srcW,
  };
}

/**
 * Evaluate per-vertex data on a subdivided mesh: for each vertex,
 * interpolate the k mask channels from its sparse sources, take the
 * argmax, and map back to scalar values — exactly what get_puzzle_pieces
 * does after `subdivide(2)` + argmax.
 *
 * @param masks   row-major (nOrigVertices x nMasks) Float64Array
 * @param uVals   unique non-zero valid data values (the class->value map)
 * @returns Float64Array of per-vertex data (NaN where class == 0)
 */
export function evaluateSubdividedData(
  sub: SubdividedMesh,
  masks: Float64Array,
  nMasks: number,
  uVals: Float64Array
): Float64Array {
  const nV = sub.positions.length / 3;
  const out = new Float64Array(nV).fill(NaN);

  for (let v = 0; v < nV; v++) {
    // find argmax class
    let best = 0;
    let bestVal = -Infinity;
    const base = v * 3;
    for (let k = 0; k < nMasks; k++) {
      let m = 0;
      for (let s = 0; s < 3; s++) {
        const idx = sub.srcIdx[base + s]!;
        if (idx === EMPTY) continue;
        m += sub.srcW[base + s]! * masks[idx * nMasks + k]!;
      }
      if (m > bestVal) {
        bestVal = m;
        best = k;
      }
    }
    if (best > 0) out[v] = uVals[best - 1]!;
  }
  return out;
}

const NaN = Number.NaN;
