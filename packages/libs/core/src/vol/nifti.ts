/**
 * Minimal NIfTI-1 reader (.nii and .nii.gz) covering what nibabel's
 * img.affine + get_fdata() produce for typical statistical maps:
 * datatype scaling (scl_slope/inter), qform/sform affines, and
 * x-fastest-on-disk voxel order.
 */

export interface NiftiVolume {
  /** voxel data in disk order: index = i + j*nx + k*nx*ny (+ t*nx*ny*nz ...) */
  data: Float32Array;
  /** dimensions per axis, e.g. [nx, ny, nz] or [nx, ny, nz, nt] */
  shape: number[];
  /** 4x4 voxel->world (mm) affine, row-major */
  affine: Float64Array;
  datatypeCode: number;
  sclSlope: number;
  sclInter: number;
}

const DT_BYTES: Record<
  number,
  { size: number; read: (dv: DataView, o: number, le: boolean) => number }
> = {
  2: { size: 1, read: (d, o) => d.getUint8(o) }, // uint8
  4: { size: 2, read: (d, o, le) => d.getInt16(o, le) }, // int16
  8: { size: 4, read: (d, o, le) => d.getInt32(o, le) }, // int32
  16: { size: 4, read: (d, o, le) => d.getFloat32(o, le) }, // float32
  64: { size: 8, read: (d, o, le) => d.getFloat64(o, le) }, // float64
  256: { size: 1, read: (d, o) => d.getInt8(o) }, // int8
  512: { size: 2, read: (d, o, le) => d.getUint16(o, le) }, // uint16
  768: { size: 4, read: (d, o, le) => d.getUint32(o, le) }, // uint32
  1024: { size: 8, read: (d, o, le) => Number(d.getBigInt64(o, le)) }, // int64
  1280: { size: 8, read: (d, o, le) => Number(d.getBigUint64(o, le)) }, // uint64
};

function u16(dv: DataView, o: number, le: boolean) {
  return dv.getUint16(o, le);
}
function i16(dv: DataView, o: number, le: boolean) {
  return dv.getInt16(o, le);
}
function f32(dv: DataView, o: number, le: boolean) {
  return dv.getFloat32(o, le);
}

/** Quaternion (b,c,d,qoffset) -> 3x3 rotation, per NIfTI-1 spec. */
function quatToRot(b: number, c: number, d: number): number[] {
  const a2 = 1 - b * b - c * c - d * d;
  const a = a2 < 0 ? 0 : Math.sqrt(a2); // spec allows a<0; clamp like nibabel
  return [
    a * a + b * b - c * c - d * d,
    2 * (b * c - a * d),
    2 * (b * d + a * c),
    2 * (b * c + a * d),
    a * a - b * b + c * c - d * d,
    2 * (c * d - a * b),
    2 * (b * d - a * c),
    2 * (c * d + a * b),
    a * a - b * b - c * c + d * d,
  ];
}

export function niftiAffine(h: {
  dim: number[];
  pixdim: number[];
  qformCode: number;
  sformCode: number;
  quatern: [number, number, number];
  qoffset: [number, number, number];
  srow: [number[], number[], number[]];
}): Float64Array {
  const m = new Float64Array(16);
  m[15] = 1;
  const pix = h.pixdim;
  // pixdim[0] is qfac: it only flips the sign of the x zoom
  const qfac = pix[0] === 0 ? 1 : pix[0]!;
  const zooms = [pix[1]!, pix[2]!, pix[3]!];
  if (qfac < 0) zooms[0] = -zooms[0]!;

  if (h.sformCode > 0) {
    // srow_* are [x,y,z,offset] rows of the voxel->world matrix
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) m[r * 4 + c] = h.srow[r]![c]!;
    }
    return m;
  }

  let rot: number[];
  let trans: [number, number, number];
  if (h.qformCode > 0) {
    rot = quatToRot(h.quatern[0], h.quatern[1], h.quatern[2]);
    trans = h.qoffset;
  } else {
    rot = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    trans = [0, 0, 0];
  }
  // M = R * diag(zooms) | trans   (column-major fill of row-major m)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      m[r * 4 + c] = rot[r * 3 + c]! * zooms[c]!;
    }
    m[r * 4 + 3] = trans[r]!;
  }
  return m;
}

/** Parse a NIfTI-1 file (.nii or .nii.gz) from bytes. */
export async function parseNifti(
  input: ArrayBuffer | Uint8Array
): Promise<NiftiVolume> {
  let buf: ArrayBuffer;
  if (input instanceof Uint8Array) {
    // sniff gzip magic and decompress if needed
    if (input.length > 2 && input[0] === 0x1f && input[1] === 0x8b) {
      const ds = new DecompressionStream('gzip');
      const stream = new Blob([input.slice().buffer as ArrayBuffer])
        .stream()
        .pipeThrough(ds);
      buf = await new Response(stream).arrayBuffer();
    } else {
      buf = input.buffer.slice(
        input.byteOffset,
        input.byteOffset + input.byteLength
      ) as ArrayBuffer;
    }
  } else {
    buf = input;
  }

  const head = new Uint8Array(buf, 0, Math.min(352, buf.byteLength));
  // endianness from sizeof_hdr (348)
  const leProbe = new DataView(head.buffer, head.byteOffset);
  let le = true;
  if (leProbe.getInt32(0, true) !== 348) {
    if (leProbe.getInt32(0, false) === 348) le = false;
    else throw new Error('brain.three.js: not a NIfTI-1 file (bad sizeof_hdr)');
  }
  const dv = new DataView(buf);

  const dim: number[] = [];
  for (let i = 0; i < 8; i++) dim.push(i16(dv, 40 + i * 2, le));
  const ndim = dim[0]!;
  const shape = dim.slice(1, 1 + ndim);
  const datatype = i16(dv, 70, le);
  const bitpix = i16(dv, 72, le);
  const pixdim: number[] = [];
  for (let i = 0; i < 8; i++) pixdim.push(f32(dv, 76 + i * 4, le));
  const voxOffset = f32(dv, 108, le);
  const sclSlope = f32(dv, 112, le);
  const sclInter = f32(dv, 116, le);
  const qformCode = i16(dv, 252, le);
  const sformCode = i16(dv, 254, le);
  const quatern: [number, number, number] = [
    f32(dv, 256, le),
    f32(dv, 260, le),
    f32(dv, 264, le),
  ];
  const qoffset: [number, number, number] = [
    f32(dv, 268, le),
    f32(dv, 272, le),
    f32(dv, 276, le),
  ];
  const srow: [number[], number[], number[]] = [
    [f32(dv, 280, le), f32(dv, 284, le), f32(dv, 288, le), f32(dv, 292, le)],
    [f32(dv, 296, le), f32(dv, 300, le), f32(dv, 304, le), f32(dv, 308, le)],
    [f32(dv, 312, le), f32(dv, 316, le), f32(dv, 320, le), f32(dv, 324, le)],
  ];

  // .hdr/.img pair: 348-byte header only, data in separate .img — we only
  // support single-file .nii(/.nii.gz); header magic check below.
  const magic = String.fromCharCode(...head.subarray(344, 348));
  // NIfTI-1 magics: '.nii', 'ni1', 'n+1' (single-file variants)
  if (
    !magic.startsWith('.nii') &&
    !magic.startsWith('ni1') &&
    !magic.startsWith('n+1')
  ) {
    throw new Error(
      'brain.three.js: only single-file .nii/.nii.gz NIfTI is supported'
    );
  }

  const dt = DT_BYTES[datatype];
  if (!dt) {
    throw new Error(
      `brain.three.js: unsupported NIfTI datatype ${datatype} (bitpix ${bitpix})`
    );
  }
  let nVox = 1;
  for (const s of shape) nVox *= s;
  const start = Math.round(voxOffset);
  const full = new Float32Array(nVox);
  const scale = sclSlope !== 0 ? sclSlope : 1;
  const inter = sclSlope !== 0 ? sclInter : 0;
  for (let i = 0; i < nVox; i++) {
    full[i] = dt.read(dv, start + i * dt.size, le) * scale + inter;
  }

  // 4D+: keep only the first volume, like img.get_fdata()[..., 0]
  let data = full;
  let outShape = shape;
  if (shape.length > 3) {
    const n3 = shape[0]! * shape[1]! * shape[2]!;
    data = full.slice(0, n3);
    outShape = shape.slice(0, 3);
    console.warn(
      `brain.three.js: detected ${shape.length}D nifti volume; using the first volume (index 0).`
    );
  }

  const affine = niftiAffine({
    dim,
    pixdim,
    qformCode,
    sformCode,
    quatern,
    qoffset,
    srow,
  });

  return {
    data,
    shape: outShape,
    affine,
    datatypeCode: datatype,
    sclSlope,
    sclInter,
  };
}

/** Invert a row-major 4x4 matrix (affine). */
export function invertAffine(m: Float64Array): Float64Array {
  // general 4x4 inverse via adjugate is overkill; affines here are
  // R*t form but sform can be sheared — do full Gauss-Jordan on 4x4.
  const a = Array.from(m);
  const inv = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (let col = 0; col < 4; col++) {
    let piv = col;
    for (let r = col + 1; r < 4; r++) {
      if (Math.abs(a[r * 4 + col]!) > Math.abs(a[piv * 4 + col]!)) piv = r;
    }
    if (piv !== col) {
      for (let c = 0; c < 4; c++) {
        [a[col * 4 + c], a[piv * 4 + c]] = [a[piv * 4 + c]!, a[col * 4 + c]!];
        [inv[col * 4 + c], inv[piv * 4 + c]] = [
          inv[piv * 4 + c]!,
          inv[col * 4 + c]!,
        ];
      }
    }
    const d = a[col * 4 + col]!;
    if (Math.abs(d) < 1e-12)
      throw new Error('brain.three.js: singular NIfTI affine');
    for (let c = 0; c < 4; c++) {
      a[col * 4 + c]! /= d;
      inv[col * 4 + c]! /= d;
    }
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const f = a[r * 4 + col]!;
      if (f === 0) continue;
      for (let c = 0; c < 4; c++) {
        a[r * 4 + c]! -= f * a[col * 4 + c]!;
        inv[r * 4 + c]! -= f * inv[col * 4 + c]!;
      }
    }
  }
  return Float64Array.from(inv);
}

/** world xyz (flat xyz) -> voxel ijk coords (flat ijk), via inv affine. */
export function worldToVoxel(
  xyz: Float32Array | Float64Array,
  inv: Float64Array
): Float64Array {
  const n = xyz.length / 3;
  const out = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = xyz[i * 3]!;
    const y = xyz[i * 3 + 1]!;
    const z = xyz[i * 3 + 2]!;
    out[i * 3] = inv[0]! * x + inv[1]! * y + inv[2]! * z + inv[3]!;
    out[i * 3 + 1] = inv[4]! * x + inv[5]! * y + inv[6]! * z + inv[7]!;
    out[i * 3 + 2] = inv[8]! * x + inv[9]! * y + inv[10]! * z + inv[11]!;
  }
  return out;
}
