import { buildAdjacency, type Adjacency } from './adjacency';
import { smoothMasksVectorized } from './smooth';

/**
 * Port of get_region_boundaries (yabplot/mesh.py): trace borders between
 * adjacent regions through the faces using the same smoothed per-region
 * fields that proc_vertices='sharp' colors with.
 *
 * Returns deduplicated points and segment endpoint index pairs.
 */

export interface BoundaryResult {
  /** deduplicated points, length nPoints * 3 */
  points: Float64Array;
  /** segment endpoint indices into points, length nSegments * 2 */
  segments: Uint32Array;
}

export function getRegionBoundaries(
  vertices: Float64Array | Float32Array,
  faces: Uint32Array,
  labels: Int32Array,
  values?: Float64Array | null,
  includeNan = true,
  regionIds?: Set<number> | null
): BoundaryResult | null {
  const nV = vertices.length / 3;
  const nF = faces.length / 3;

  // u_labs = sorted unique labels; inv = inverse indices
  const labSet = new Set<number>();
  for (let i = 0; i < nV; i++) labSet.add(labels[i]!);
  const uLabs = Int32Array.from(labSet).sort();
  const nLabs = uLabs.length;
  if (nLabs < 2) return null;
  const labIndex = new Map<number, number>();
  uLabs.forEach((l, i) => labIndex.set(l, i));
  const inv = new Uint8Array(nV);
  for (let i = 0; i < nV; i++) inv[i] = labIndex.get(labels[i]!)!;

  // smooth per-region fields (identical to the 'sharp' path)
  const adj: Adjacency = buildAdjacency(faces, nV);
  const masks = new Float64Array(nV * nLabs);
  for (let i = 0; i < nV; i++) masks[i * nLabs + inv[i]!] = 1;
  const smooth = smoothMasksVectorized(adj, masks, nLabs, 4);

  const region = new Uint8Array(nV);
  for (let i = 0; i < nV; i++) {
    let best = 0;
    let bestV = -Infinity;
    for (let k = 0; k < nLabs; k++) {
      const v = smooth[i * nLabs + k]!;
      if (v > bestV) {
        bestV = v;
        best = k;
      }
    }
    region[i] = best;
  }

  // unique undirected edges, sorted by (v0*n+v1) like np.unique, plus
  // per-face edge ids
  const edgeKeyToId = new Map<number, number>();
  const edgePairs: [number, number][] = [];
  const rawFaceEdgeIds = new Uint32Array(nF * 3);
  const edgeId = (a: number, b: number): number => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = lo * nV + hi;
    const hit = edgeKeyToId.get(key);
    if (hit !== undefined) return hit;
    const id = edgePairs.length;
    edgeKeyToId.set(key, id);
    edgePairs.push([lo, hi]);
    return id;
  };
  for (let t = 0; t < nF; t++) {
    const a = faces[t * 3]!;
    const b = faces[t * 3 + 1]!;
    const c = faces[t * 3 + 2]!;
    rawFaceEdgeIds[t * 3] = edgeId(a, b);
    rawFaceEdgeIds[t * 3 + 1] = edgeId(b, c);
    rawFaceEdgeIds[t * 3 + 2] = edgeId(c, a);
  }
  const order = edgePairs
    .map((_, i) => i)
    .sort(
      (x, y) =>
        edgePairs[x]![0] * nV +
        edgePairs[x]![1] -
        (edgePairs[y]![0] * nV + edgePairs[y]![1])
    );
  const remap = new Uint32Array(edgePairs.length);
  const nEdges = edgePairs.length;
  const eu0 = new Uint32Array(nEdges);
  const eu1 = new Uint32Array(nEdges);
  order.forEach((old, newIdx) => {
    remap[old] = newIdx;
    const [a, b] = edgePairs[old]!;
    eu0[newIdx] = a;
    eu1[newIdx] = b;
  });
  const faceEdgeIds = new Uint32Array(rawFaceEdgeIds);
  for (let i = 0; i < faceEdgeIds.length; i++) {
    faceEdgeIds[i] = remap[faceEdgeIds[i]!]!;
  }

  // crossing points on crossed edges
  const pointIdOfEdge = new Int32Array(nEdges).fill(-1);
  const pts: number[] = [];
  const ptPairA: number[] = [];
  const ptPairB: number[] = [];
  for (let e = 0; e < nEdges; e++) {
    const a = eu0[e]!;
    const b = eu1[e]!;
    const ra = region[a]!;
    const rb = region[b]!;
    if (ra === rb) continue;
    const d0 = smooth[a * nLabs + ra]! - smooth[a * nLabs + rb]!;
    const d1 = smooth[b * nLabs + rb]! - smooth[b * nLabs + ra]!;
    let t = d0 + d1 > 0 ? d0 / (d0 + d1) : 0.5;
    t = Math.min(0.99, Math.max(0.01, t));
    const id = ptPairA.length;
    pointIdOfEdge[e] = id;
    pts.push(
      vertices[a * 3]! + t * (vertices[b * 3]! - vertices[a * 3]!),
      vertices[a * 3 + 1]! + t * (vertices[b * 3 + 1]! - vertices[a * 3 + 1]!),
      vertices[a * 3 + 2]! + t * (vertices[b * 3 + 2]! - vertices[a * 3 + 2]!)
    );
    ptPairA.push(uLabs[ra]!);
    ptPairB.push(uLabs[rb]!);
  }
  const nCross = ptPairA.length;
  if (nCross === 0) return null;

  // per-face segments; pairIdx references the crossing point whose
  // (labelA,labelB) pair the segment inherits (mirrors seg_pairs).
  // Python emits all 2-crossed segments first, then the three spokes of
  // every 3-crossed face grouped by spoke index — preserve that order.
  const twoSegs: [number, number][] = [];
  const twoPairs: [number, number][] = [];
  const threeIds: number[][] = [];
  const threeCenters: number[] = [];
  for (let t = 0; t < nF; t++) {
    const ids = [
      pointIdOfEdge[faceEdgeIds[t * 3]!]!,
      pointIdOfEdge[faceEdgeIds[t * 3 + 1]!]!,
      pointIdOfEdge[faceEdgeIds[t * 3 + 2]!]!,
    ];
    const crossedIds = ids.filter((x) => x >= 0);
    if (crossedIds.length === 2) {
      const sorted = [...crossedIds].sort((x, y) => x - y);
      const p0 = sorted[0]!;
      const p1 = sorted[1]!;
      twoSegs.push([p0, p1]);
      twoPairs.push([ptPairA[p0]!, ptPairB[p0]!]);
    } else if (crossedIds.length === 3) {
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const id of crossedIds) {
        cx += pts[id * 3]!;
        cy += pts[id * 3 + 1]!;
        cz += pts[id * 3 + 2]!;
      }
      threeCenters.push(nCross + threeIds.length);
      pts.push(cx / 3, cy / 3, cz / 3);
      threeIds.push(crossedIds);
    }
  }

  const segs: [number, number][] = [];
  const segPairs: [number, number][] = [];
  for (let i = 0; i < twoSegs.length; i++) {
    segs.push(twoSegs[i]!);
    segPairs.push(twoPairs[i]!);
  }
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < threeIds.length; i++) {
      const id = threeIds[i]![k]!;
      segs.push([id, threeCenters[i]!]);
      segPairs.push([ptPairA[id]!, ptPairB[id]!]);
    }
  }
  if (segs.length === 0) return null;

  // keep filter: selected region ids / include_nan handling
  let keep = new Uint8Array(segs.length).fill(1);
  if (regionIds != null) {
    for (let i = 0; i < segs.length; i++) {
      const [a, b] = segPairs[i]!;
      keep[i] = regionIds.has(a) || regionIds.has(b) ? 1 : 0;
    }
  }
  if (!includeNan && values) {
    const hasData = new Set<number>();
    for (let i = 0; i < nV; i++) {
      if (!Number.isNaN(values[i]!)) hasData.add(labels[i]!);
    }
    for (let i = 0; i < segs.length; i++) {
      if (!keep[i]) continue;
      const [a, b] = segPairs[i]!;
      keep[i] = hasData.has(a) || hasData.has(b) ? 1 : 0;
    }
  }

  const keptSegs: [number, number][] = [];
  for (let i = 0; i < segs.length; i++) if (keep[i]) keptSegs.push(segs[i]!);
  if (keptSegs.length === 0) return null;

  // dedupe points used by kept segments (np.unique over flattened ids)
  const usedSet = new Set<number>();
  for (const [a, b] of keptSegs) {
    usedSet.add(a);
    usedSet.add(b);
  }
  const used = Int32Array.from(usedSet).sort((x, y) => x - y);
  const newId = new Map<number, number>();
  used.forEach((old, i) => newId.set(old, i));

  const points = new Float64Array(used.length * 3);
  used.forEach((old, i) => {
    points[i * 3] = pts[old * 3]!;
    points[i * 3 + 1] = pts[old * 3 + 1]!;
    points[i * 3 + 2] = pts[old * 3 + 2]!;
  });
  const segments = new Uint32Array(keptSegs.length * 2);
  keptSegs.forEach(([a, b], i) => {
    segments[i * 2] = newId.get(a)!;
    segments[i * 2 + 1] = newId.get(b)!;
  });

  return { points, segments };
}
