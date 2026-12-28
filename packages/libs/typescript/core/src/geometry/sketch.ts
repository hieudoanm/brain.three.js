import { computeVertexNormals } from './normals';
import type { MeshData } from './puzzle';

/**
 * Port of the 'sketch' style helpers from scene.py::add_drawing_to_view:
 * silhouette-ish contour lines where the surface turns away from the
 * camera, plus stipple dots weighted by (1 - |facing|)^3.
 */

/** mulberry32 — small seeded PRNG (Python uses np.random.default_rng;
 *  the audit decided on a seeded JS RNG for sketch dots). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** facing = vertex normals . view direction (view_pos is a unit axis) */
export function facingValues(
  positions: Float64Array | Float32Array,
  faces: Uint32Array,
  viewDir: [number, number, number]
): Float32Array {
  const normals = computeVertexNormals(positions, faces);
  const n = normals.length / 3;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] =
      normals[i * 3]! * viewDir[0] +
      normals[i * 3 + 1]! * viewDir[1] +
      normals[i * 3 + 2]! * viewDir[2];
  }
  return out;
}

/**
 * Marching-triangles contour at level 0 of the facing field — the
 * browser equivalent of mesh.contour([0], scalars='Facing').
 * Returns segments as flat endpoint pairs (not deduplicated).
 */
export function contourSegmentsAtZero(
  positions: Float64Array | Float32Array,
  faces: Uint32Array,
  facing: Float32Array
): { points: Float64Array; segments: Uint32Array } {
  const pts: number[] = [];
  const segs: number[] = [];
  // edge -> point id cache so shared crossings weld
  const edgePt = new Map<number, number>();
  const nV = positions.length / 3;

  const interp = (a: number, b: number): number => {
    const fa = facing[a]!;
    const fb = facing[b]!;
    const t = fa + fb !== 0 ? fa / (fa - fb) : 0.5;
    const id = pts.length / 3;
    pts.push(
      positions[a * 3]! + t * (positions[b * 3]! - positions[a * 3]!),
      positions[a * 3 + 1]! +
        t * (positions[b * 3 + 1]! - positions[a * 3 + 1]!),
      positions[a * 3 + 2]! +
        t * (positions[b * 3 + 2]! - positions[a * 3 + 2]!)
    );
    return id;
  };

  const crossing = (a: number, b: number): number => {
    const key = a < b ? a * nV + b : b * nV + a;
    const hit = edgePt.get(key);
    if (hit !== undefined) return hit;
    const id = interp(a, b);
    edgePt.set(key, id);
    return id;
  };

  for (let t = 0; t < faces.length; t += 3) {
    const ids = [faces[t]!, faces[t + 1]!, faces[t + 2]!];
    const d = [facing[ids[0]!]!, facing[ids[1]!]!, facing[ids[2]!]!];
    // count sign changes; treat exact zeros as positive-side
    const s = d.map((x) => (x >= 0 ? 1 : -1));
    const crossings: number[] = [];
    for (let e = 0; e < 3; e++) {
      const i0 = e;
      const i1 = (e + 1) % 3;
      if (s[i0] !== s[i1]) {
        crossings.push(crossing(ids[i0]!, ids[i1]!));
      }
    }
    if (crossings.length === 2) {
      segs.push(crossings[0]!, crossings[1]!);
    } else if (crossings.length > 2) {
      // rare degenerate case: connect consecutive crossings cyclically
      for (let k = 0; k + 1 < crossings.length; k++) {
        segs.push(crossings[k]!, crossings[k + 1]!);
      }
    }
  }
  return {
    points: Float64Array.from(pts),
    segments: Uint32Array.from(segs),
  };
}

/**
 * scatter_dots port: sample the surface with density dots/mm^2, keeping
 * each with probability = interpolated shade at the sample point.
 * shade is per-vertex in [0,1].
 */
export function scatterDots(
  positions: Float64Array | Float32Array,
  faces: Uint32Array,
  shade: Float32Array | Float64Array,
  density = 24.0,
  seed = 0
): Float64Array {
  const rng = mulberry32(seed);
  const nF = faces.length / 3;

  // triangle areas for weighted sampling
  const areas = new Float64Array(nF);
  let totalArea = 0;
  for (let t = 0; t < nF; t++) {
    const a = faces[t * 3]! * 3;
    const b = faces[t * 3 + 1]! * 3;
    const c = faces[t * 3 + 2]! * 3;
    const abx = positions[b]! - positions[a]!;
    const aby = positions[b + 1]! - positions[a + 1]!;
    const abz = positions[b + 2]! - positions[a + 2]!;
    const acx = positions[c]! - positions[a]!;
    const acy = positions[c + 1]! - positions[a + 1]!;
    const acz = positions[c + 2]! - positions[a + 2]!;
    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    const area = 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
    areas[t] = area;
    totalArea += area;
  }
  if (totalArea <= 0) return new Float64Array(0);

  // cumulative distribution for area-weighted triangle choice
  const cum = new Float64Array(nF);
  let acc = 0;
  for (let t = 0; t < nF; t++) {
    acc += areas[t]! / totalArea;
    cum[t] = acc;
  }

  const nDots = Math.floor(density * totalArea);
  const out: number[] = [];

  // alias-free sampling: binary search on cum
  const pickTri = (): number => {
    const r = rng();
    let lo = 0;
    let hi = nF - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid]! < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  for (let d = 0; d < nDots; d++) {
    const t = pickTri();
    // uniform point in triangle (sqrt trick for uniform area sampling —
    // numpy's dirichlet([1,1,1]) is equivalent)
    let u = rng();
    let w = rng();
    if (u + w > 1) {
      u = 1 - u;
      w = 1 - w;
    }
    const i0 = faces[t * 3]!;
    const i1 = faces[t * 3 + 1]!;
    const i2 = faces[t * 3 + 2]!;
    const va = 1 - u - w;
    const shadeAt = va * shade[i0]! + u * shade[i1]! + w * shade[i2]!;
    if (rng() >= shadeAt) continue;
    out.push(
      va * positions[i0 * 3]! + u * positions[i1 * 3]! + w * positions[i2 * 3]!,
      va * positions[i0 * 3 + 1]! +
        u * positions[i1 * 3 + 1]! +
        w * positions[i2 * 3 + 1]!,
      va * positions[i0 * 3 + 2]! +
        u * positions[i1 * 3 + 2]! +
        w * positions[i2 * 3 + 2]!
    );
  }
  return Float64Array.from(out);
}

/** Hexagonal dot discs as a mesh (radius 0.08, 6 sides), facing viewDir. */
export function dotsToMesh(
  points: Float64Array,
  viewDir: [number, number, number],
  offset = 0.3,
  radius = 0.08
): MeshData {
  const n = points.length / 3;
  if (n === 0)
    return { positions: new Float64Array(0), faces: new Uint32Array(0) };

  // build orthonormal basis perpendicular to viewDir
  const d = new Float64Array(viewDir);
  const ref = Math.abs(d[1]!) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let t1 = [
    d[1]! * ref[2]! - d[2]! * ref[1]!,
    d[2]! * ref[0]! - d[0]! * ref[2]!,
    d[0]! * ref[1]! - d[1]! * ref[0]!,
  ];
  const tl = Math.hypot(...t1) || 1;
  t1 = t1.map((x) => x / tl);
  const t2 = [
    d[1]! * t1[2]! - d[2]! * t1[1]!,
    d[2]! * t1[0]! - d[0]! * t1[2]!,
    d[0]! * t1[1]! - d[1]! * t1[0]!,
  ];

  const pos = new Float64Array(n * 7 * 3); // center + 6 rim verts
  const faces = new Uint32Array(n * 6 * 3);
  for (let i = 0; i < n; i++) {
    const cx = points[i * 3]! + offset * d[0]!;
    const cy = points[i * 3 + 1]! + offset * d[1]!;
    const cz = points[i * 3 + 2]! + offset * d[2]!;
    const base = i * 7;
    pos[base * 3] = cx;
    pos[base * 3 + 1] = cy;
    pos[base * 3 + 2] = cz;
    for (let k = 0; k < 6; k++) {
      const th = (k / 6) * Math.PI * 2;
      const c = Math.cos(th) * radius;
      const s = Math.sin(th) * radius;
      const vx = t1[0]! * c + t2[0]! * s;
      const vy = t1[1]! * c + t2[1]! * s;
      const vz = t1[2]! * c + t2[2]! * s;
      pos[(base + 1 + k) * 3] = cx + vx;
      pos[(base + 1 + k) * 3 + 1] = cy + vy;
      pos[(base + 1 + k) * 3 + 2] = cz + vz;
    }
    for (let k = 0; k < 6; k++) {
      faces[(i * 6 + k) * 3] = base;
      faces[(i * 6 + k) * 3 + 1] = base + 1 + k;
      faces[(i * 6 + k) * 3 + 2] = base + 1 + ((k + 1) % 6);
    }
  }
  return { positions: pos, faces };
}
