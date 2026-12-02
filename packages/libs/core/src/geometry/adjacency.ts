/**
 * Mesh adjacency structures, ported from yabplot/mesh.py.
 *
 * Python builds a scipy csc_matrix with one entry per unique neighbour
 * (duplicates summed then binarised). We store the same thing as CSR:
 * for every vertex, the sorted list of distinct neighbour vertex indices.
 */

export interface Adjacency {
  /** CSR indptr, length nVertices + 1 */
  indptr: Uint32Array;
  /** CSR indices (neighbours), length = indptr[nVertices] */
  indices: Uint32Array;
  /** degree per vertex (= indptr[i+1] - indptr[i]) */
  degree: Float64Array;
  /** unique undirected edges, flattened [a,b,a,b,...] with a < b */
  edges: Uint32Array;
}

/** Unique undirected edges as [a, b] pairs with a < b. */
export function buildEdges(faces: Uint32Array, nVertices: number): Uint32Array {
  const nFaces = faces.length / 3;
  const seen = new Set<number>();
  const edges: number[] = [];
  const key = (a: number, b: number) =>
    a < b ? a * nVertices + b : b * nVertices + a;
  for (let t = 0; t < nFaces; t++) {
    const a = faces[t * 3]!;
    const b = faces[t * 3 + 1]!;
    const c = faces[t * 3 + 2]!;
    for (const [i, j] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      const k = key(i, j);
      if (!seen.has(k)) {
        seen.add(k);
        edges.push(Math.min(i, j), Math.max(i, j));
      }
    }
  }
  return new Uint32Array(edges);
}

export function buildAdjacency(
  faces: Uint32Array,
  nVertices: number
): Adjacency {
  const edges = buildEdges(faces, nVertices);
  const counts = new Uint32Array(nVertices);
  for (let e = 0; e < edges.length; e += 2) {
    counts[edges[e]!]!++;
    counts[edges[e + 1]!]!++;
  }
  const indptr = new Uint32Array(nVertices + 1);
  for (let i = 0; i < nVertices; i++) indptr[i + 1] = indptr[i]! + counts[i]!;
  const indices = new Uint32Array(indptr[nVertices]!);
  const cursor = indptr.slice(0, nVertices);
  for (let e = 0; e < edges.length; e += 2) {
    const a = edges[e]!;
    const b = edges[e + 1]!;
    indices[cursor[a]!] = b;
    cursor[a]!++;
    indices[cursor[b]!] = a;
    cursor[b]!++;
  }
  const degree = new Float64Array(nVertices);
  for (let i = 0; i < nVertices; i++) {
    const d = indptr[i + 1]! - indptr[i]!;
    degree[i] = d === 0 ? 1 : d; // Python: deg[deg==0]=1
  }
  return { indptr, indices, degree, edges };
}
