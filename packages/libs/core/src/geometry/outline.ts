import { computeVertexNormals } from './normals';
import type { MeshData } from './puzzle';

/**
 * Port of make_outline_mesh (yabplot/mesh.py): a copy of a closed mesh
 * grown along its vertex normals by `line_width`. Rendered with front-face
 * culling it leaves only an outline around the silhouette.
 */
export function makeOutlineMesh(
  positions: Float64Array | Float32Array,
  faces: Uint32Array,
  lineWidth: number
): MeshData {
  const nV = positions.length / 3;
  let f = faces;

  // a negative signed volume means the faces point inwards -> flip
  let volume = 0;
  for (let t = 0; t < f.length; t += 3) {
    const a = f[t]! * 3;
    const b = f[t + 1]! * 3;
    const c = f[t + 2]! * 3;
    const ax = positions[a]!;
    const ay = positions[a + 1]!;
    const az = positions[a + 2]!;
    const bx = positions[b]!;
    const by = positions[b + 1]!;
    const bz = positions[b + 2]!;
    const cx = positions[c]!;
    const cy = positions[c + 1]!;
    const cz = positions[c + 2]!;
    volume +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);
  }
  if (volume < 0) {
    f = Uint32Array.from(f);
    for (let t = 0; t < f.length; t += 3) {
      const tmp = f[t + 1]!;
      f[t + 1] = f[t + 2]!;
      f[t + 2] = tmp;
    }
  }

  // vertex normals (split_vertices=False -> area-weighted, shared verts)
  const normals = computeVertexNormals(positions, f);

  const grown = new Float64Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    grown[i * 3] = positions[i * 3]! + lineWidth * normals[i * 3]!;
    grown[i * 3 + 1] = positions[i * 3 + 1]! + lineWidth * normals[i * 3 + 1]!;
    grown[i * 3 + 2] = positions[i * 3 + 2]! + lineWidth * normals[i * 3 + 2]!;
  }

  // face normals on the ORIGINAL surface (for the crease test)
  const nF = f.length / 3;
  const keepFaces: number[] = [];
  for (let t = 0; t < nF; t++) {
    const a = f[t * 3]! * 3;
    const b = f[t * 3 + 1]! * 3;
    const c = f[t * 3 + 2]! * 3;
    // original-surface face normal
    const bax = positions[b]! - positions[a]!;
    const bay = positions[b + 1]! - positions[a + 1]!;
    const baz = positions[b + 2]! - positions[a + 2]!;
    const cax = positions[c]! - positions[a]!;
    const cay = positions[c + 1]! - positions[a + 1]!;
    const caz = positions[c + 2]! - positions[a + 2]!;
    let nx = bay * caz - baz * cay;
    let ny = baz * cax - bax * caz;
    let nz = bax * cay - bay * cax;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;

    // grown-face edges
    const g = [a, b, c];
    const e0 = [
      grown[g[1]! * 3]! - grown[g[0]! * 3]!,
      grown[g[1]! * 3 + 1]! - grown[g[0]! * 3 + 1]!,
      grown[g[1]! * 3 + 2]! - grown[g[0]! * 3 + 2]!,
    ];
    const e1 = [
      grown[g[2]! * 3]! - grown[g[1]! * 3]!,
      grown[g[2]! * 3 + 1]! - grown[g[1]! * 3 + 1]!,
      grown[g[2]! * 3 + 2]! - grown[g[1]! * 3 + 2]!,
    ];
    const cx = e0[1]! * e1[2]! - e0[2]! * e1[1]!;
    const cy = e0[2]! * e1[0]! - e0[0]! * e1[2]!;
    const cz = e0[0]! * e1[1]! - e0[1]! * e1[0]!;
    if (cx * nx + cy * ny + cz * nz > 0) {
      keepFaces.push(f[t * 3]!, f[t * 3 + 1]!, f[t * 3 + 2]!);
    }
  }

  return {
    positions: grown,
    faces: Uint32Array.from(keepFaces),
  };
}
