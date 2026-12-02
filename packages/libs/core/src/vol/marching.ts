/**
 * Voxelwise isosurface extraction — port of the mesh-extraction half of
 * plot_voxelwise (yabplot/plotting.py): threshold resolution, optional
 * Gaussian blur, nested isosurfaces via contouring, affine transform and
 * optional Laplacian smoothing.
 *
 * Python uses pyvista's contour (vtkContourFilter = marching cubes). We
 * use marching tetrahedra (6 tets per cube) — same isosurface semantics,
 * slightly different tessellation. Runs inside the volume worker.
 */

export interface VoxelShell {
  /** world-space vertex positions (indexed, unique verts) */
  positions: Float32Array;
  /** triangle indices, 3 per triangle */
  indices: Uint32Array;
  /** isosurface level this shell was extracted at */
  level: number;
}

export interface VoxelExtraction {
  vmin: number;
  vmax: number;
  /** resolved absolute threshold */
  threshold: number;
  /** isolevel arrays (endpoint-inclusive linspace), for contour outlines */
  posLevels: number[];
  negLevels: number[];
  /** sorted by |level| ascending (outermost first), like Python's sorted_shells */
  shells: VoxelShell[];
}

export interface ExtractShellsOptions {
  /** float, or 'NN%' percentile string, or null/undefined */
  threshold?: number | string | null | undefined;
  nLevels?: number | undefined;
  blurSigma?: number | undefined;
  smoothI?: number | undefined;
  smoothF?: number | undefined;
  vminmax?: [number | null, number | null] | undefined;
}

/** numpy.percentile with default 'linear' interpolation, on sorted input. */
export function percentile(sorted: ArrayLike<number>, q: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0]!;
  const rank = (q / 100) * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.min(lo + 1, n - 1);
  const f = rank - lo;
  return sorted[lo]! * (1 - f) + sorted[hi]! * f;
}

function reflectIdx(i: number, n: number): number {
  // scipy 'reflect' mode: symmetric about the edge sample (-1->0, n->n-1)
  if (i < 0) return -i - 1;
  if (i >= n) return 2 * n - 1 - i;
  return i;
}

/** scipy.ndimage.gaussian_filter(data, sigma, mode='reflect', truncate=4). */
export function gaussianBlur3D(
  data: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  sigma: number
): Float32Array {
  const sd = Math.abs(sigma);
  if (!(sd > 0)) return data;
  const truncate = 4.0;
  const lw = Math.trunc(truncate * sd + 0.5);
  const radius = Math.max(1, lw);
  const w = new Float64Array(2 * radius + 1);
  let wsum = 0;
  for (let t = -radius; t <= radius; t++) {
    const v = Math.exp(-0.5 * (t / sd) * (t / sd));
    w[t + radius] = v;
    wsum += v;
  }
  for (let i = 0; i < w.length; i++) w[i]! /= wsum;

  const nxy = nx * ny;
  const tmp = new Float32Array(data.length);
  const out = new Float32Array(data.length);

  const pass = (src: Float32Array, dst: Float32Array, axis: 0 | 1 | 2) => {
    if (axis === 0) {
      for (let k = 0; k < nz; k++) {
        for (let j = 0; j < ny; j++) {
          const base = j * nx + k * nxy;
          for (let i = 0; i < nx; i++) {
            let acc = 0;
            for (let t = -radius; t <= radius; t++) {
              acc += w[t + radius]! * src[base + reflectIdx(i + t, nx)]!;
            }
            dst[base + i] = acc;
          }
        }
      }
    } else if (axis === 1) {
      for (let k = 0; k < nz; k++) {
        for (let i = 0; i < nx; i++) {
          const kbase = k * nxy + i;
          for (let j = 0; j < ny; j++) {
            let acc = 0;
            for (let t = -radius; t <= radius; t++) {
              acc += w[t + radius]! * src[kbase + nx * reflectIdx(j + t, ny)]!;
            }
            dst[kbase + nx * j] = acc;
          }
        }
      }
    } else {
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const ibase = j * nx + i;
          for (let k = 0; k < nz; k++) {
            let acc = 0;
            for (let t = -radius; t <= radius; t++) {
              acc += w[t + radius]! * src[ibase + nxy * reflectIdx(k + t, nz)]!;
            }
            dst[ibase + nxy * k] = acc;
          }
        }
      }
    }
  };

  pass(data, tmp, 0);
  pass(tmp, out, 1);
  pass(out, tmp, 2);
  return tmp;
}

/* ------------------------------------------------------------------ */
/* marching tetrahedra                                                 */
/* ------------------------------------------------------------------ */

// 6-tet decomposition of a cube around the body diagonal corner0-corner7.
// Cube corner c has offset bits (c&1, (c>>1)&1, (c>>2)&1) = (x,y,z).
const TETS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 1, 3, 7],
  [0, 3, 2, 7],
  [0, 2, 6, 7],
  [0, 6, 4, 7],
  [0, 4, 5, 7],
  [0, 5, 1, 7],
];

const f32buf = new Float32Array(1);
const u32buf = new Uint32Array(f32buf.buffer);

function bits(x: number): number {
  f32buf[0] = x;
  return u32buf[0]!;
}

function hash3(x: number, y: number, z: number): number {
  let h =
    (bits(x) * 0x9e3779b1) ^ (bits(y) * 0x85ebca6b) ^ (bits(z) * 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) | 0;
}

/** Per-level vertex weld: intersection points on shared grid edges are
 *  bit-identical, so a hash-map weld produces indexed geometry. */
class LevelBuilder {
  pos: number[] = [];
  idx: number[] = [];
  private cache = new Map<number, number[]>();

  addVert(x: number, y: number, z: number): number {
    const fx = Math.fround(x);
    const fy = Math.fround(y);
    const fz = Math.fround(z);
    const h = hash3(fx, fy, fz);
    const bucket = this.cache.get(h);
    if (bucket) {
      for (const vi of bucket) {
        const o = vi * 3;
        if (
          this.pos[o] === fx &&
          this.pos[o + 1] === fy &&
          this.pos[o + 2] === fz
        ) {
          return vi;
        }
      }
      bucket.push(this.pos.length / 3);
    } else {
      this.cache.set(h, [this.pos.length / 3]);
    }
    this.pos.push(fx, fy, fz);
    return this.pos.length / 3 - 1;
  }

  addTri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
}

function upperBound(arr: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid]! <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export interface RawVolume {
  data: Float32Array;
  shape: [number, number, number]; // [nx, ny, nz], x fastest
  affine: Float64Array; // row-major 4x4 voxel->world
}

/**
 * Port of the extraction half of plot_voxelwise. `data` may contain NaN
 * (converted to 0, like np.nan_to_num). Returns world-space shells.
 */
export function extractVoxelShells(
  vol: RawVolume,
  opts: ExtractShellsOptions = {}
): VoxelExtraction {
  const { data: raw, shape, affine } = vol;
  const [nx, ny, nz] = shape;
  const nxy = nx * ny;
  const nVox = nx * ny * nz;
  if (raw.length !== nVox) {
    throw new Error(
      `brain.three.js: volume data length ${raw.length} != ${nx}x${ny}x${nz}`
    );
  }

  // nan -> 0
  const data = new Float32Array(raw);
  for (let i = 0; i < data.length; i++) {
    if (Number.isNaN(data[i]!)) data[i] = 0;
  }

  const nLevels = Math.max(1, Math.floor(opts.nLevels ?? 20));
  const thrOpt = opts.threshold;

  // ---- threshold resolution (plotting.py:1786-1792) ----
  let actualThreshold: number;
  if (typeof thrOpt === 'string' && thrOpt.trimEnd().endsWith('%')) {
    const perc = parseFloat(thrOpt);
    const nz_: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== 0) nz_.push(Math.abs(data[i]!));
    }
    nz_.sort((a, b) => a - b);
    actualThreshold = nz_.length ? percentile(nz_, perc) : 1e-6;
  } else if (typeof thrOpt === 'number' && Number.isFinite(thrOpt)) {
    actualThreshold = thrOpt;
  } else {
    actualThreshold = 1e-6;
  }

  // ---- vmin/vmax resolution (plotting.py:1795-1813) ----
  const surviving: number[] = [];
  let hasNegative = false;
  const bbox = { i0: nx, i1: -1, j0: ny, j1: -1, k0: nz, k1: -1 };
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      const rowBase = j * nx + k * nxy;
      for (let i = 0; i < nx; i++) {
        const v = data[rowBase + i]!;
        if (Math.abs(v) >= actualThreshold) {
          surviving.push(v);
          if (v < -actualThreshold) hasNegative = true;
          if (i < bbox.i0) bbox.i0 = i;
          if (i > bbox.i1) bbox.i1 = i;
          if (j < bbox.j0) bbox.j0 = j;
          if (j > bbox.j1) bbox.j1 = j;
          if (k < bbox.k0) bbox.k0 = k;
          if (k > bbox.k1) bbox.k1 = k;
        }
      }
    }
  }
  if (surviving.length === 0) {
    throw new Error(
      `brain.three.js: no voxels found above threshold ${actualThreshold}.`
    );
  }
  surviving.sort((a, b) => a - b);
  const absSurv = surviving.map(Math.abs).sort((a, b) => a - b);

  let vminAuto: number;
  let vmaxAuto: number;
  if (hasNegative) {
    const limit = Math.max(percentile(absSurv, 99), actualThreshold * 1.1);
    vminAuto = -limit;
    vmaxAuto = limit;
  } else {
    vminAuto = percentile(surviving, 1);
    vmaxAuto = percentile(surviving, 99);
    if (vminAuto === vmaxAuto) {
      vminAuto = surviving[0]!;
      vmaxAuto = surviving[surviving.length - 1]!;
    }
  }
  const vmin = opts.vminmax?.[0] ?? vminAuto;
  const vmax = opts.vminmax?.[1] ?? vmaxAuto;

  // ---- blur ----
  const blurSigma = opts.blurSigma ?? 0;
  const field =
    blurSigma > 0 ? gaussianBlur3D(data, nx, ny, nz, blurSigma) : data;

  // ---- levels (plotting.py:1822-1823) ----
  const posLevels: number[] = [];
  if (vmax > actualThreshold) {
    for (let i = 0; i < nLevels; i++) {
      posLevels.push(
        actualThreshold + ((vmax - actualThreshold) * i) / (nLevels - 1 || 1)
      );
    }
  }
  const negLevels: number[] = [];
  if (vmin < -actualThreshold) {
    for (let i = 0; i < nLevels; i++) {
      negLevels.push(
        -actualThreshold + ((vmin + actualThreshold) * i) / (nLevels - 1 || 1)
      );
    }
  }
  // np.linspace is endpoint-inclusive; guard nLevels===1 division
  if (nLevels === 1) {
    posLevels.length = 0;
    negLevels.length = 0;
    if (vmax > actualThreshold) posLevels.push(actualThreshold);
    if (vmin < -actualThreshold) negLevels.push(-actualThreshold);
  }

  // all levels ascending: neg (vmin -> -thr, reversed) then pos (thr -> vmax)
  const allLevels = Float64Array.from(
    [...negLevels]
      .reverse()
      .concat(posLevels)
      .sort((a, b) => a - b)
  );
  const levelBuilders: LevelBuilder[] = Array.from(
    { length: allLevels.length },
    () => new LevelBuilder()
  );

  // ---- cube scan ----
  const cornerOff = new Int32Array(8);
  for (let c = 0; c < 8; c++) {
    cornerOff[c] = (c & 1) + nx * ((c >> 1) & 1) + nxy * ((c >> 2) & 1);
  }
  const gMin = allLevels[0]!;
  const gMax = allLevels[allLevels.length - 1]!;
  const vals = new Float64Array(8);
  // tet-local corner values + sorted order scratch
  const tv = new Float64Array(4);
  const order = new Uint8Array(4);
  const sv = new Float64Array(4);

  const ci0 = Math.max(0, bbox.i0 - 1);
  const ci1 = Math.min(nx - 2, bbox.i1);
  const cj0 = Math.max(0, bbox.j0 - 1);
  const cj1 = Math.min(ny - 2, bbox.j1);
  const ck0 = Math.max(0, bbox.k0 - 1);
  const ck1 = Math.min(nz - 2, bbox.k1);
  if (ci1 < ci0 || cj1 < cj0 || ck1 < ck0 || allLevels.length === 0) {
    // no cubes can contain a level
  } else {
    for (let k = ck0; k <= ck1; k++) {
      for (let j = cj0; j <= cj1; j++) {
        for (let i = ci0; i <= ci1; i++) {
          const base = i + nx * j + nxy * k;
          let cMin = Infinity;
          let cMax = -Infinity;
          for (let c = 0; c < 8; c++) {
            const v = field[base + cornerOff[c]!]!;
            vals[c] = v;
            if (v < cMin) cMin = v;
            if (v > cMax) cMax = v;
          }
          // fast reject: every |level| >= threshold, and levels span [gMin,gMax]
          if (cMax < actualThreshold && cMin > -actualThreshold) continue;
          if (cMax <= gMin || cMin >= gMax) continue;

          for (const tet of TETS) {
            for (let t = 0; t < 4; t++) {
              tv[t] = vals[tet[t]!]!;
              order[t] = t;
            }
            // insertion sort 4 elems by value
            for (let a = 1; a < 4; a++) {
              const ov = tv[a]!;
              const oo = order[a]!;
              let b = a - 1;
              while (b >= 0 && tv[b]! > ov) {
                tv[b + 1] = tv[b]!;
                order[b + 1] = order[b]!;
                b--;
              }
              tv[b + 1] = ov;
              order[b + 1] = oo;
            }
            for (let t = 0; t < 4; t++) sv[t] = tv[t]!;

            // gaps (sv[g], sv[g+1]] — half-open so each level emits once
            for (let g = 0; g < 3; g++) {
              const lo = sv[g]!;
              const hi = sv[g + 1]!;
              if (hi <= lo) continue;
              let li = upperBound(allLevels, lo);
              const liEnd = upperBound(allLevels, hi);
              for (; li < liEnd; li++) {
                const L = allLevels[li]!;
                const above = order.subarray(g + 1, 4);
                const below = order.subarray(0, g + 1);
                const nA = above.length;
                const nB = below.length;
                // intersection points: every above-below edge pair
                const pts = new Array<number>(nA * nB);
                let p = 0;
                for (let ai = 0; ai < nA; ai++) {
                  const ca = tet[above[ai]!]!;
                  const va = vals[ca]!;
                  const ax = i + (ca & 1);
                  const ay = j + ((ca >> 1) & 1);
                  const az = k + ((ca >> 2) & 1);
                  for (let bi = 0; bi < nB; bi++) {
                    const cb = tet[below[bi]!]!;
                    const vb = vals[cb]!;
                    const t = (va - L) / (va - vb);
                    const bx = i + (cb & 1);
                    const by = j + ((cb >> 1) & 1);
                    const bz = k + ((cb >> 2) & 1);
                    pts[p++] = levelBuilders[li]!.addVert(
                      ax + t * (bx - ax),
                      ay + t * (by - ay),
                      az + t * (bz - az)
                    );
                  }
                }
                const lb = levelBuilders[li]!;
                if (nA * nB === 3) {
                  lb.addTri(pts[0]!, pts[1]!, pts[2]!);
                } else {
                  // quad: pts order a0b0,a0b1,a1b0,a1b1 -> cycle a0b0,a0b1,a1b1,a1b0
                  lb.addTri(pts[0]!, pts[1]!, pts[3]!);
                  lb.addTri(pts[0]!, pts[3]!, pts[2]!);
                }
              }
            }
          }
        }
      }
    }
  }

  // ---- finalize shells: voxel->world, optional smoothing ----
  const shells: VoxelShell[] = [];
  for (let li = 0; li < allLevels.length; li++) {
    const lb = levelBuilders[li]!;
    const nT = lb.idx.length / 3;
    if (nT === 0) continue;
    const nV = lb.pos.length / 3;

    // affine transform (voxel index coords -> world mm)
    const pos = new Float32Array(nV * 3);
    for (let v = 0; v < nV; v++) {
      const x = lb.pos[v * 3]!;
      const y = lb.pos[v * 3 + 1]!;
      const z = lb.pos[v * 3 + 2]!;
      pos[v * 3] =
        affine[0]! * x + affine[1]! * y + affine[2]! * z + affine[3]!;
      pos[v * 3 + 1] =
        affine[4]! * x + affine[5]! * y + affine[6]! * z + affine[7]!;
      pos[v * 3 + 2] =
        affine[8]! * x + affine[9]! * y + affine[10]! * z + affine[11]!;
    }
    let indices = Uint32Array.from(lb.idx);

    const smoothI = Math.floor(opts.smoothI ?? 0);
    if (smoothI > 0) {
      smoothIndexed(pos, indices, smoothI, opts.smoothF ?? 0);
    }

    shells.push({ positions: pos, indices, level: allLevels[li]! });
  }
  shells.sort((a, b) => Math.abs(a.level) - Math.abs(b.level));
  if (shells.length === 0) {
    throw new Error(
      'brain.three.js: extracted mesh has no vertices. Adjust threshold or blur_sigma.'
    );
  }

  return {
    vmin,
    vmax,
    threshold: actualThreshold,
    posLevels,
    negLevels,
    shells,
  };
}

/** Jacobi Laplacian smoothing on indexed geometry (world space). */
function smoothIndexed(
  pos: Float32Array,
  idx: Uint32Array,
  nIter: number,
  relax: number
): void {
  const nV = pos.length / 3;
  if (nV === 0 || relax === 0) return;
  const adj: number[][] = new Array(nV);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]!;
    const b = idx[t + 1]!;
    const c = idx[t + 2]!;
    (adj[a] ??= []).push(b, c);
    (adj[b] ??= []).push(a, c);
    (adj[c] ??= []).push(a, b);
  }
  for (let v = 0; v < nV; v++) {
    const nb = adj[v];
    if (nb && nb.length > 1) {
      nb.sort((x, y) => x - y);
      let w = 1;
      for (let i = 1; i < nb.length; i++) {
        if (nb[i] !== nb[w - 1]) nb[w++] = nb[i]!;
      }
      nb.length = w;
    }
  }
  const next = new Float32Array(pos.length);
  for (let it = 0; it < nIter; it++) {
    for (let v = 0; v < nV; v++) {
      const nb = adj[v];
      const o = v * 3;
      if (!nb || nb.length === 0) {
        next[o] = pos[o]!;
        next[o + 1] = pos[o + 1]!;
        next[o + 2] = pos[o + 2]!;
        continue;
      }
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (const u of nb) {
        mx += pos[u * 3]!;
        my += pos[u * 3 + 1]!;
        mz += pos[u * 3 + 2]!;
      }
      const inv = 1 / nb.length;
      next[o] = pos[o]! + relax * (mx * inv - pos[o]!);
      next[o + 1] = pos[o + 1]! + relax * (my * inv - pos[o + 1]!);
      next[o + 2] = pos[o + 2]! + relax * (mz * inv - pos[o + 2]!);
    }
    pos.set(next);
  }
}
