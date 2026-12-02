import { getBrain3D, raw } from '@/lib/meta/decode.js';

export const hex = (c) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
export const ramp = (colour) => {
  const c = hex(colour),
    lo = c.map((v) => v * 0.22 + 0.1),
    hi = c.map((v) => v + (1 - v) * 0.75);
  return (t) =>
    t < 0.55
      ? lo.map((v, i) => v + ((c[i] - v) * t) / 0.55)
      : c.map((v, i) => v + ((hi[i] - v) * (t - 0.55)) / 0.45);
};
export const smooth = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

// ---- shared decoded mesh (row-independent), built once ----
let shared = null;
export function brainShared() {
  if (shared) return shared;
  const B = getBrain3D(),
    M = B.mesh,
    q = new Int16Array(raw(M.pos)),
    pos = new Float32Array(q.length).map((_, i) => q[i] / M.q),
    idx = new Uint16Array(raw(M.faces)),
    nrm = new Float32Array(pos.length);
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [idx[f] * 3, idx[f + 1] * 3, idx[f + 2] * 3],
      u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]),
      v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]),
      n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
    [a, b, c].forEach((o) => n.forEach((x, k) => (nrm[o + k] += x)));
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
    nrm[i] /= l;
    nrm[i + 1] /= l;
    nrm[i + 2] /= l;
  }
  const Sh = M.shell,
    sp = [],
    sn = [],
    se = [],
    si = [];
  for (let i = 0; i < Sh.nt; i++)
    for (let j = 0; j < Sh.np; j++) {
      const t = ((Sh.tmax * i) / (Sh.nt - 1)) * (Math.PI / 180),
        f = (2 * Math.PI * j) / (Sh.np - 1),
        d = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)];
      d.forEach(
        (x, k) => (
          sp.push(Sh.center[k] + x * Sh.radii[k]),
          sn.push(x / Sh.radii[k])
        )
      );
      const x = Math.max(0, (i / (Sh.nt - 1) - 0.72) / 0.28);
      se.push(x * x * (3 - 2 * x));
      if (i < Sh.nt - 1 && j < Sh.np - 1) {
        const a = i * Sh.np + j;
        si.push(a, a + Sh.np, a + 1, a + 1, a + Sh.np, a + Sh.np + 1);
      }
    }
  shared = {
    B,
    M,
    nv: pos.length / 3,
    pos,
    nrm,
    idx,
    shellPos: new Float32Array(sp),
    shellNrm: new Float32Array(sn),
    shellEdge: new Float32Array(se),
    shellIdx: new Uint16Array(si),
    shellNv: sp.length / 3,
    label: new Uint16Array(raw(M.label)),
    sulc: new Uint8Array(raw(M.sulc)),
  };
  return shared;
}

// per-row vertex colours + point data (ported rowData)
export function rowData(S, row, colour) {
  const M = S.M,
    R = ramp(colour),
    gy = M.grey,
    nv = S.nv,
    col = new Float32Array(nv * 4),
    area = row.area ? new Uint8Array(raw(row.area)) : null;
  for (let i = 0; i < nv; i++) {
    const lab = S.label[i],
      v = area && lab ? area[lab] : 0,
      g = lab ? gy.gyri + ((gy.sulci - gy.gyri) * S.sulc[i]) / 255 : gy.medial,
      c = v ? R((v - 1) / 254) : [g, g, g];
    col.set([c[0], c[1], c[2], 1], i * 4);
  }
  const out = { col };
  const P = row.contacts || row.sensors;
  if (P) {
    const q = new Int16Array(raw(P.pos)),
      v = new Uint8Array(raw(P.v)),
      n = P.n,
      data = new Float32Array(n * 8),
      [dNs, d0, d1] = P.dot,
      rmin = P.rmin != null ? P.rmin / row.vmax : 0;
    for (let i = 0; i < n; i++) {
      const f = (v[i] - 1) / 254,
        grow = Math.min(1, Math.max(0, (f - rmin) / Math.max(1 - rmin, 1e-6))),
        c = v[i] ? R(f) : [0.3, 0.32, 0.36];
      data.set(
        [
          q[i * 3] / M.q,
          q[i * 3 + 1] / M.q,
          q[i * 3 + 2] / M.q,
          c[0],
          c[1],
          c[2],
          v[i] ? 1 : 0.7,
          v[i] ? d0 + (d1 - d0) * grow : dNs,
        ],
        i * 8
      );
    }
    out.pts = { data, n };
  }
  if (row.sensors) {
    const s = new Uint8Array(raw(row.sensors.shell)),
      sc = new Float32Array(s.length * 4);
    for (let i = 0; i < s.length; i++) {
      const c = s[i] === 255 ? [0, 0, 0] : R(s[i] / 254);
      sc.set(
        [c[0], c[1], c[2], s[i] === 255 ? 0.03 : 0.06 + 0.42 * (s[i] / 254)],
        i * 4
      );
    }
    out.shell = sc;
  }
  return out;
}

export function rotation(yaw, pitch) {
  const a = (yaw * Math.PI) / 180,
    b = (pitch * Math.PI) / 180,
    ca = Math.cos(a),
    sa = Math.sin(a),
    cb = Math.cos(b),
    sb = Math.sin(b);
  const X = [sa, -ca, 0],
    Z0 = [-ca, -sa, 0],
    Y = [-sb * Z0[0], -sb * Z0[1], cb],
    Z = [cb * Z0[0], cb * Z0[1], sb];
  return new Float32Array([
    X[0],
    Y[0],
    Z[0],
    X[1],
    Y[1],
    Z[1],
    X[2],
    Y[2],
    Z[2],
  ]);
}
