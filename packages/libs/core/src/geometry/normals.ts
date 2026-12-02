/** Per-vertex normals (area-weighted), matching pv.compute_normals style. */

export function computeVertexNormals(
  positions: Float64Array | Float32Array,
  faces: Uint32Array
): Float32Array {
  const n = positions.length / 3;
  const normals = new Float64Array(n * 3);
  const p = positions;

  for (let t = 0; t < faces.length; t += 3) {
    const a = faces[t]! * 3;
    const b = faces[t + 1]! * 3;
    const c = faces[t + 2]! * 3;
    // face normal = cross(b-a, c-a), magnitude = 2*area
    const abx = p[b]! - p[a]!;
    const aby = p[b + 1]! - p[a + 1]!;
    const abz = p[b + 2]! - p[a + 2]!;
    const acx = p[c]! - p[a]!;
    const acy = p[c + 1]! - p[a + 1]!;
    const acz = p[c + 2]! - p[a + 2]!;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    for (const v of [faces[t]!, faces[t + 1]!, faces[t + 2]!]) {
      normals[v * 3]! += nx;
      normals[v * 3 + 1]! += ny;
      normals[v * 3 + 2]! += nz;
    }
  }

  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = normals[i * 3]!;
    const y = normals[i * 3 + 1]!;
    const z = normals[i * 3 + 2]!;
    const len = Math.sqrt(x * x + y * y + z * z);
    if (len > 0) {
      out[i * 3] = x / len;
      out[i * 3 + 1] = y / len;
      out[i * 3 + 2] = z / len;
    }
  }
  return out;
}
