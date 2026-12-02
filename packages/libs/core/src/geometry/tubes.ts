import * as THREE from 'three';

/**
 * Build a merged tube mesh around line segments — the browser equivalent
 * of pyvista's `lines.strip().tube(radius, n_sides=8)`.
 *
 * @param points   flat segment endpoints already expanded? No — pass
 *                 deduplicated points + segment index pairs.
 * @param radius   tube radius in mesh units (mm)
 * @param sides    radial resolution (Python uses 8)
 */
export function tubeFromSegments(
  points: Float64Array | Float32Array,
  segments: Uint32Array,
  radius: number,
  sides = 8
): THREE.BufferGeometry {
  const nSeg = segments.length / 2;
  const vertsPerSeg = sides * 2 + 2; // two rings + two cap centers
  const pos = new Float32Array(nSeg * vertsPerSeg * 3);
  const idx = new Uint32Array(nSeg * (sides * 6 + sides * 6)); // sides quads*2tris*3 + 2 caps*sides*3
  let v = 0;
  let ii = 0;

  const dir = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 1).normalize();
  const ring = new THREE.Vector3();

  for (let s = 0; s < nSeg; s++) {
    const a = segments[s * 2]! * 3;
    const b = segments[s * 2 + 1]! * 3;
    const px = points[a]!;
    const py = points[a + 1]!;
    const pz = points[a + 2]!;
    const qx = points[b]!;
    const qy = points[b + 1]!;
    const qz = points[b + 2]!;

    dir.set(qx - px, qy - py, qz - pz);
    const len = dir.length();
    if (len < 1e-9) {
      // degenerate segment: emit a tiny sphere-ish stub so indices stay aligned
      dir.set(0, 0, 1);
    } else {
      dir.divideScalar(len);
    }
    t1.crossVectors(
      dir,
      Math.abs(dir.y) < 0.9 ? up : new THREE.Vector3(1, 0, 0)
    ).normalize();
    t2.crossVectors(dir, t1).normalize();

    const base = v;
    // ring A (at p) and ring B (at q); cap centers last
    for (let k = 0; k < sides; k++) {
      const th = (k / sides) * Math.PI * 2;
      const cx = Math.cos(th);
      const sy = Math.sin(th);
      const ox = (t1.x * cx + t2.x * sy) * radius;
      const oy = (t1.y * cx + t2.y * sy) * radius;
      const oz = (t1.z * cx + t2.z * sy) * radius;
      // ring A
      pos[(base + k) * 3] = px + ox;
      pos[(base + k) * 3 + 1] = py + oy;
      pos[(base + k) * 3 + 2] = pz + oz;
      // ring B
      pos[(base + sides + k) * 3] = qx + ox;
      pos[(base + sides + k) * 3 + 1] = qy + oy;
      pos[(base + sides + k) * 3 + 2] = qz + oz;
    }
    const cA = base + sides * 2;
    const cB = cA + 1;
    pos[cA * 3] = px;
    pos[cA * 3 + 1] = py;
    pos[cA * 3 + 2] = pz;
    pos[cB * 3] = qx;
    pos[cB * 3 + 1] = qy;
    pos[cB * 3 + 2] = qz;

    // side quads
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      const a0 = base + k;
      const a1 = base + k1;
      const b0 = base + sides + k;
      const b1 = base + sides + k1;
      idx[ii++] = a0;
      idx[ii++] = b0;
      idx[ii++] = a1;
      idx[ii++] = a1;
      idx[ii++] = b0;
      idx[ii++] = b1;
    }
    // caps (fans)
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      idx[ii++] = cA;
      idx[ii++] = base + k1;
      idx[ii++] = base + k;
      idx[ii++] = cB;
      idx[ii++] = base + sides + k;
      idx[ii++] = base + sides + k1;
    }
    v += vertsPerSeg;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}
