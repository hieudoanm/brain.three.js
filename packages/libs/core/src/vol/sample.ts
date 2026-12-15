import type { NiftiVolume } from './nifti';

/**
 * Port of scipy.ndimage.map_coordinates for order 0 (nearest) and
 * order 1 (trilinear), mode='nearest' (edge replication), over the
 * first 3 axes of a NIfTI volume stored in disk order
 * (i fastest, then j, then k; extra axes are ignored — callers slice
 * vol[..., 0] like nibabel's [..., 0] fallback upstream).
 */
export type Interpolation = 'linear' | 'nearest';

function clampIdx(v: number, n: number): number {
  return v < 0 ? 0 : v >= n ? n - 1 : v;
}

/** Sample a 3D volume (shape [nx,ny,nz]) at voxel coords (flat ijk triples). */
export function sampleVolume(
  vol: NiftiVolume,
  vox: Float64Array,
  interpolation: Interpolation
): Float32Array {
  const [nx = 0, ny = 0, nz = 0] = vol.shape;
  const data = vol.data;
  const n = vox.length / 3;
  const out = new Float32Array(n);
  const strideY = nx!;
  const strideZ = nx! * ny!;

  if (interpolation === 'nearest') {
    for (let p = 0; p < n; p++) {
      const i = clampIdx(Math.floor(vox[p * 3]! + 0.5), nx);
      const j = clampIdx(Math.floor(vox[p * 3 + 1]! + 0.5), ny);
      const k = clampIdx(Math.floor(vox[p * 3 + 2]! + 0.5), nz);
      out[p] = data[i + j * strideY + k * strideZ]!;
    }
    return out;
  }

  // trilinear
  for (let p = 0; p < n; p++) {
    const x = vox[p * 3]!;
    const y = vox[p * 3 + 1]!;
    const z = vox[p * 3 + 2]!;
    const i0 = Math.floor(x);
    const j0 = Math.floor(y);
    const k0 = Math.floor(z);
    const fx = x - i0;
    const fy = y - j0;
    const fz = z - k0;

    // clamp the 8 corner indices (mode='nearest')
    const iA = clampIdx(i0, nx);
    const iB = clampIdx(i0 + 1, nx);
    const jA = clampIdx(j0, ny);
    const jB = clampIdx(j0 + 1, ny);
    const kA = clampIdx(k0, nz);
    const kB = clampIdx(k0 + 1, nz);

    const v000 = data[iA + jA * strideY + kA * strideZ]!;
    const v100 = data[iB + jA * strideY + kA * strideZ]!;
    const v010 = data[iA + jB * strideY + kA * strideZ]!;
    const v110 = data[iB + jB * strideY + kA * strideZ]!;
    const v001 = data[iA + jA * strideY + kB * strideZ]!;
    const v101 = data[iB + jA * strideY + kB * strideZ]!;
    const v011 = data[iA + jB * strideY + kB * strideZ]!;
    const v111 = data[iB + jB * strideY + kB * strideZ]!;

    const c00 = v000 + fx * (v100 - v000);
    const c10 = v010 + fx * (v110 - v010);
    const c01 = v001 + fx * (v101 - v001);
    const c11 = v011 + fx * (v111 - v011);
    const c0 = c00 + fy * (c10 - c00);
    const c1 = c01 + fy * (c11 - c01);
    out[p] = c0 + fz * (c1 - c0);
  }
  return out;
}
