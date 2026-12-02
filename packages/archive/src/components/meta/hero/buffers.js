import * as THREE from 'three';
import { NF, hex } from './timeline.js';

export const ROLES = [
  0, 1, 2, 3, 10, 11, 12, 20, 21, 30, 31, 32, 33, 34, 40, 50, 51, 52, 53, 54, 4,
  5, 60, 61,
];
const LOOK = {
  0: ['#b4c0d2', 0.95, 0.95, 0, 0.7, 1.8, 0, 0],
  1: ['#5d6f8c', 0.0, 0.8, 0, 0.6, 0.5, 0, 0],
  2: ['#b8c2d0', 0, 1.0, 2, 0.0, 0, 0, 0],
  3: ['#b4c0d2', 0.42, 0.9, 0, 0.7, 1.6, 0, 0],
  4: ['#b4c0d2', 0.14, 0.8, 0, 0.7, 0.6, 0, 0],
  5: ['#b8c2d0', 0.0, 1.0, 2, 0.0, 0, 0, 0],
  10: ['#5aa2ff', 0.95, 2.5, 0, 0, 0, 1.3, 0.35],
  11: ['#1877F2', 0.8, 0.9, 0, 0, 0, 0.6, 0],
  12: ['#1877F2', 0.62, 0.8, 0, 0, 0, 0.5, 0],
  20: ['#2fd3bb', 0.62, 1.15, 1, 0, 0, 1.6, 0.25],
  21: ['#0EAC96', 0.26, 0.8, 0, 0, 0, 0, 0],
  30: ['#a283f2', 0.95, 2.0, 0, 0, 0, 1.8, 0.4],
  31: ['#7c55e6', 0.7, 0.8, 0, 0, 0, 0.6, 0],
  32: ['#6a3fe0', 0.5, 0.7, 0, 0, 0, 0, 0],
  33: ['#cbd5e1', 0.3, 0.7, 0, 0, 0, 0, 0],
  34: ['#a283f2', 0.95, 1.5, 0, 0, 0, 1.8, 0.4],
  40: ['#E42C97', 0.4, 2.7, 1, 0, 0, 0.9, 0.1],
  50: ['#fb9a50', 0.95, 2.9, 0, 0, 0, 0.2, 0.05],
  51: ['#F0701A', 0.9, 1.05, 0, 0, 0, 0.2, 0],
  52: ['#e2e8f0', 0.9, 2.5, 0, 0, 0, 0.2, 0.05],
  53: ['#cbd5e1', 0.75, 0.95, 0, 0, 0, 0.1, 0],
  54: ['#fb9a50', 0.2, 0.8, 0, 0, 0, 0, 0],
  60: ['#f472b6', 1.0, 1.35, 0, 0, 0, 0, 0],
  61: ['#E42C97', 0.6, 0.9, 0, 0, 0, 0, 0],
};

const mrand = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function lightPaths(D, N, rawBin) {
  const fNirs = D.forms.find((f) => f.name === 'fNIRS');
  const L = {};
  // rebuild the fNIRS form arrays exactly like the form loop in createRenderer
  const role = new Uint8Array(rawBin(fNirs.role)),
    prm = new Uint8Array(rawBin(fNirs.param));
  const sig = new Uint8Array(rawBin(fNirs.sig));
  const mv = new Uint8Array(rawBin(fNirs.mv)),
    site = new Int16Array(rawBin(fNirs.site));
  const home = new Int16Array(rawBin(D.home)),
    Q = D.q;
  const pos = new Float32Array(N * 3),
    nrm = new Float32Array(N * 3);
  let k = 0;
  for (let i = 0; i < N; i++) {
    const moved = (mv[i >> 3] >> (7 - (i & 7))) & 1;
    for (let c = 0; c < 3; c++) {
      pos[i * 3 + c] = (moved ? site[k * 3 + c] : home[i * 3 + c]) / Q;
      // normals: fNIRS sites carry no siteN in the original lightPaths? original uses L.nrm from form build
    }
    if (moved) k++;
  }
  // original lightPaths uses L.pos/L.nrm/L.role/L.sig/L.prm from the built form buffers;
  // rebuild nrm the same way (siteN when present)
  const siteN = fNirs.siteN != null ? new Int8Array(rawBin(fNirs.siteN)) : null,
    homeN = new Int8Array(rawBin(D.homeN));
  k = 0;
  for (let i = 0; i < N; i++) {
    const moved = (mv[i >> 3] >> (7 - (i & 7))) & 1;
    for (let c = 0; c < 3; c++)
      nrm[i * 3 + c] =
        (moved && siteN ? siteN[k * 3 + c] : homeN[i * 3 + c]) / 127;
    if (moved) k++;
  }
  L.pos = pos;
  L.nrm = nrm;
  L.role = role;
  L.sig = sig;
  L.prm = prm;

  const M = 44,
    src = [],
    det = [],
    chans = new Map();
  const at = (a, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];
  for (let i = 0; i < N; i++) {
    const r = L.role[i];
    if (r === 50) src.push({ P: at(L.pos, i), n: at(L.nrm, i) });
    else if (r === 52) det.push({ P: at(L.pos, i), n: at(L.nrm, i) });
    else if (r === 54) {
      if (!chans.has(L.sig[i])) chans.set(L.sig[i], []);
      chans.get(L.sig[i]).push({ P: at(L.pos, i), s: L.prm[i] / 255 });
    }
  }
  const near = (list, P) => {
    let best = null,
      bd = Infinity;
    for (const o of list) {
      const d =
        (o.P[0] - P[0]) ** 2 + (o.P[1] - P[1]) ** 2 + (o.P[2] - P[2]) ** 2;
      if (d < bd) ((bd = d), (best = o));
    }
    return best;
  };
  const rnd = mrand(0x51a7);
  src.forEach((o) => (o.off = -0.1 + 0.42 * rnd()));
  const posA = [],
    nrmA = [],
    kA = [];
  const put = (P, n, kind, s, off) => (
    posA.push(...P),
    nrmA.push(...n),
    kA.push(kind, s, off, 0)
  );
  src.forEach((o) => put(o.P, o.n, 1, 0, o.off));
  for (const pts of chans.values()) {
    pts.sort((a, b) => a.s - b.s);
    const S = near(src, pts[0].P),
      T = near(det, pts[pts.length - 1].P);
    const nx = S.n[0] + T.n[0],
      ny = S.n[1] + T.n[1],
      nz = S.n[2] + T.n[2],
      nl = Math.hypot(nx, ny, nz) || 1,
      nn = [nx / nl, ny / nl, nz / nl];
    for (let j = 0; j < M; j++) {
      const s = j / (M - 1),
        dd = 13.5 * Math.pow(Math.sin(Math.PI * s), 0.9);
      put(
        [0, 1, 2].map((c) => S.P[c] + (T.P[c] - S.P[c]) * s - nn[c] * dd),
        nn,
        0,
        s,
        S.off
      );
    }
    put(T.P, T.n, 2, 1, S.off);
  }
  return { pos: posA, nrm: nrmA, k: kA };
}

let cached = null;
export function getHeroBuffers(D) {
  if (!cached) cached = buildBuffers(D);
  return cached;
}

// Builds every BufferGeometry + static uniform array the scene needs.
// Returns plain data only; materials/objects stay in component.jsx.
export function buildBuffers(D) {
  const N = D.N,
    Q = D.q,
    rawBin = (i) => D.bin[i];

  // ---- per-form attributes ----
  const compact = new Float32Array(64).fill(0);
  ROLES.forEach((r, i) => (compact[r] = i));
  const formAttrs = D.forms.map((F) => {
    const role = new Uint8Array(rawBin(F.role)),
      prm = new Uint8Array(rawBin(F.param)),
      sig = new Uint8Array(rawBin(F.sig)),
      del = new Uint8Array(rawBin(F.delay)),
      mv = new Uint8Array(rawBin(F.mv)),
      site = new Int16Array(rawBin(F.site)),
      siteN = new Int8Array(rawBin(F.siteN));
    const home = new Int16Array(rawBin(D.home)),
      homeN = new Int8Array(rawBin(D.homeN));
    const pos = new Float32Array(N * 3),
      nrm = new Float32Array(N * 3),
      meta = new Float32Array(N * 4);
    let k = 0;
    for (let i = 0; i < N; i++) {
      const moved = (mv[i >> 3] >> (7 - (i & 7))) & 1;
      for (let c = 0; c < 3; c++) {
        pos[i * 3 + c] = (moved ? site[k * 3 + c] : home[i * 3 + c]) / Q;
        nrm[i * 3 + c] = (moved ? siteN[k * 3 + c] : homeN[i * 3 + c]) / 127;
      }
      if (moved) k++;
      meta[i * 4] = compact[F.name === 'mix' && role[i] === 0 ? 5 : role[i]];
      meta[i * 4 + 1] = prm[i] / 255;
      meta[i * 4 + 2] = del[i] / 255;
      meta[i * 4 + 3] = sig[i] / 255;
    }
    return {
      pos: new THREE.BufferAttribute(pos, 3),
      nrm: new THREE.BufferAttribute(nrm, 3),
      meta: new THREE.BufferAttribute(meta, 4),
    };
  });
  const rbuf = new THREE.BufferAttribute(
    (() => {
      const rr = new Float32Array(N * 4),
        r = mrand(0x9e3779b9);
      for (let i = 0; i < rr.length; i++) rr[i] = r();
      return rr;
    })(),
    4
  );

  // pair geometries: selfG[k] = hold on form k, nextG[k] = morph k -> k+1
  const pairGeom = (a, b) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('aPA', formAttrs[a].pos);
    g.setAttribute('aPB', formAttrs[b].pos);
    g.setAttribute('aNA', formAttrs[a].nrm);
    g.setAttribute('aNB', formAttrs[b].nrm);
    g.setAttribute('aMA', formAttrs[a].meta);
    g.setAttribute('aMB', formAttrs[b].meta);
    g.setAttribute('aR', rbuf);
    g.setDrawRange(0, N);
    return g;
  };
  const selfG = formAttrs.map((_, k) => pairGeom(k, k));
  const nextG = formAttrs.map((_, k) => pairGeom(k, (k + 1) % NF));

  // ---- digits ----
  const G = D.dig,
    gp = new Int16Array(rawBin(G.pos)),
    gn = new Int8Array(rawBin(G.nrm)),
    gi = new Uint8Array(rawBin(G.info));
  const dpos = new Float32Array(G.n * 3),
    dnrm = new Float32Array(G.n * 3),
    dinfo = new Float32Array(G.n * 2),
    dseed = new Float32Array(G.n * 4),
    r2 = mrand(20261208);
  for (let i = 0; i < G.n * 3; i++)
    ((dpos[i] = gp[i] / Q), (dnrm[i] = gn[i] / 127));
  for (let i = 0; i < G.n; i++) {
    dinfo[i * 2] = gi[i * 2] / 255;
    dinfo[i * 2 + 1] = gi[i * 2 + 1];
    dseed[i * 4] = r2();
    dseed[i * 4 + 1] = r2();
    dseed[i * 4 + 2] = r2();
    dseed[i * 4 + 3] = i / 20000;
  }
  const digGeom = new THREE.BufferGeometry();
  digGeom.setAttribute('aPos', new THREE.BufferAttribute(dpos, 3));
  digGeom.setAttribute('aNrm', new THREE.BufferAttribute(dnrm, 3));
  digGeom.setAttribute('aInfo', new THREE.BufferAttribute(dinfo, 2));
  digGeom.setAttribute('aSeed', new THREE.BufferAttribute(dseed, 4));
  digGeom.setDrawRange(0, 0);

  // ---- occluder ----
  const ov = new Int16Array(rawBin(D.occ.v)),
    of = new Uint16Array(rawBin(D.occ.f));
  const vp = new Float32Array(ov.length).map((_, i) => ov[i] / Q),
    vn = new Float32Array(ov.length);
  for (let f = 0; f < of.length; f += 3) {
    const a = of[f] * 3,
      b = of[f + 1] * 3,
      c = of[f + 2] * 3;
    const ux = vp[b] - vp[a],
      uy = vp[b + 1] - vp[a + 1],
      uz = vp[b + 2] - vp[a + 2];
    const wx = vp[c] - vp[a],
      wy = vp[c + 1] - vp[a + 1],
      wz = vp[c + 2] - vp[a + 2];
    const nx = uy * wz - uz * wy,
      ny = uz * wx - ux * wz,
      nz = ux * wy - uy * wx;
    for (const o of [a, b, c])
      ((vn[o] += nx), (vn[o + 1] += ny), (vn[o + 2] += nz));
  }
  for (let i = 0; i < vn.length; i += 3) {
    const l = Math.hypot(vn[i], vn[i + 1], vn[i + 2]) || 1;
    ((vn[i] /= l), (vn[i + 1] /= l), (vn[i + 2] /= l));
  }
  const occGeom = new THREE.BufferGeometry();
  occGeom.setAttribute('p', new THREE.BufferAttribute(vp, 3));
  occGeom.setAttribute('n', new THREE.BufferAttribute(vn, 3));
  occGeom.setIndex(new THREE.BufferAttribute(of, 1));

  // ---- light paths ----
  const lit = lightPaths(D, N, rawBin);
  const litGeom = new THREE.BufferGeometry();
  litGeom.setAttribute(
    'aPos',
    new THREE.BufferAttribute(new Float32Array(lit.pos), 3)
  );
  litGeom.setAttribute(
    'aNrm',
    new THREE.BufferAttribute(new Float32Array(lit.nrm), 3)
  );
  litGeom.setAttribute(
    'aK',
    new THREE.BufferAttribute(new Float32Array(lit.k), 4)
  );
  litGeom.setDrawRange(0, lit.pos.length / 3);

  // ---- static colour uniforms ----
  const col = [],
    aux = [],
    gain = [];
  ROLES.forEach((r) => {
    const L = LOOK[r].slice(),
      c = hex(L[0]);
    col.push(c[0], c[1], c[2], L[1]);
    aux.push(L[2], L[3], L[4], L[5]);
    gain.push(L[6], L[7], 0, 0);
  });
  const ie = new Float32Array(24),
    fr = new Float32Array(48),
    fq = new Float32Array(48);
  (D.sites?.ieeg || [])
    .slice(0, 6)
    .forEach((p, k) => ie.set([p[0], p[1], p[2], (k * 0.37) % 1], k * 4));
  (D.sites?.fmri || []).slice(0, 12).forEach((b, k) => {
    fr.set([b[0], b[1], b[2], b[5]], k * 4);
    fq.set([b[3], b[4], 0, 0], k * 4);
  });

  return {
    selfG,
    nextG,
    digGeom,
    dig: { n: G.n, rad: G.rad },
    occGeom,
    litGeom,
    col,
    aux,
    gain,
    ie,
    fr,
    fq,
  };
}
