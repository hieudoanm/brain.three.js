/**
 * Builds a small MNI-aligned NIfTI-1 volume in memory — gaussian "activation"
 * blobs at approximate MNI152 coordinates — for the vertexwise/voxelwise
 * gallery demos. No assets required; returns an ArrayBuffer ready to pass as
 * `nii` to projectVol2Surf / plotVoxelwise.
 */

// MNI152-ish coverage at 3 mm: x [-96,96], y [-120,120], z [-108,108]
const NX = 64;
const NY = 80;
const NZ = 72;
const VOX = 3;
const OX = -96;
const OY = -120;
const OZ = -108;

/** [x, y, z, amplitude, sigma(mm)] in MNI world coordinates */
const BLOBS: [number, number, number, number, number][] = [
  [-48, 30, 30, 1.6, 9],
  [-30, -35, 45, 1.1, 8],
  [-55, -10, 10, 0.9, 7],
  [48, 30, 30, -1.4, 9],
  [30, -35, 45, -1.0, 8],
  [55, -10, 10, -0.8, 7],
  [-20, 65, 15, 0.8, 8],
  [20, 65, 15, -0.7, 8],
  [0, -55, 55, 0.6, 10],
  [-15, 10, 65, 0.5, 8],
  [15, 10, 65, -0.5, 8],
];

export async function syntheticNifti(): Promise<ArrayBuffer> {
  const nVox = NX * NY * NZ;
  const data = new Float32Array(nVox);
  for (let k = 0; k < NZ; k++) {
    const z = OZ + k * VOX;
    for (let j = 0; j < NY; j++) {
      const y = OY + j * VOX;
      for (let i = 0; i < NX; i++) {
        const x = OX + i * VOX;
        let v = 0;
        for (const [bx, by, bz, amp, sig] of BLOBS) {
          const dx = x - bx;
          const dy = y - by;
          const dz = z - bz;
          const d2 = (dx * dx + dy * dy + dz * dz) / (2 * sig * sig);
          if (d2 < 18) v += amp * Math.exp(-d2);
        }
        data[i + j * NX + k * NX * NY] = v;
      }
    }
  }

  const header = new ArrayBuffer(352);
  const dv = new DataView(header);
  const le = true;

  dv.setInt32(0, 348, le); // sizeof_hdr
  // dim[0]=ndim, then nx,ny,nz (rest 1)
  dv.setInt16(40, 3, le);
  dv.setInt16(42, NX, le);
  dv.setInt16(44, NY, le);
  dv.setInt16(46, NZ, le);
  for (let i = 4; i < 8; i++) dv.setInt16(40 + i * 2, 1, le);
  dv.setInt16(70, 16, le); // datatype = float32
  dv.setInt16(72, 32, le); // bitpix
  dv.setFloat32(76, 1, le); // pixdim[0] = qfac
  dv.setFloat32(80, VOX, le);
  dv.setFloat32(84, VOX, le);
  dv.setFloat32(88, VOX, le);
  dv.setFloat32(108, 352, le); // vox_offset
  dv.setFloat32(112, 1, le); // scl_slope
  dv.setFloat32(116, 0, le); // scl_inter
  dv.setInt16(252, 0, le); // qform_code = none
  dv.setInt16(254, 1, le); // sform_code = scanner
  // srow_x/y/z (voxel -> world, already in mm)
  const srows: [number, number, number, number][] = [
    [VOX, 0, 0, OX],
    [0, VOX, 0, OY],
    [0, 0, VOX, OZ],
  ];
  srows.forEach((row, r) => {
    row.forEach((v, c) => dv.setFloat32(280 + r * 16 + c * 4, v, le));
  });
  // magic '.nii\0' at offset 344
  dv.setUint8(344, 0x2e); // .
  dv.setUint8(345, 0x6e); // n
  dv.setUint8(346, 0x69); // i
  dv.setUint8(347, 0x69); // i

  const out = new ArrayBuffer(352 + nVox * 4);
  new Uint8Array(out, 0, 352).set(new Uint8Array(header));
  new Float32Array(out, 352).set(data);
  return out;
}
