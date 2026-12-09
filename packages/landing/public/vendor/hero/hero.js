(() => {
  'use strict';
  const A64 =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
    V64 = new Uint8Array(128),
    TYPED = { b: Int8Array, B: Uint8Array, h: Int16Array, H: Uint16Array };
  [...A64].forEach((c, i) => (V64[c.charCodeAt(0)] = i));
  function unpack([codec, type, n, s, txt]) {
    const a = new TYPED[type](n);
    let k = 0;
    if (codec === 'b') {
      const b = atob(txt.replace(/-/g, '+').replace(/_/g, '/')),
        u = new Uint8Array(a.buffer);
      for (; k < b.length && k < u.length; k++) u[k] = b.charCodeAt(k);
      if (b.length !== u.length)
        throw new Error('hero: geometry array of the wrong size');
      return a.buffer;
    }
    for (let i = 0; i < txt.length && k <= n; k++) {
      let x = 0,
        m = 1,
        c;
      do {
        c = V64[txt.charCodeAt(i++)];
        x += (c & 31) * m;
        m *= 32;
      } while (c & 32);
      a[k] = (x & 1 ? -(x + 1) / 2 : x / 2) + (s && k >= s ? a[k - s] : 0);
    }
    if (k !== n) throw new Error('hero: geometry array of the wrong size');
    return a.buffer;
  }
  const PARTS = window.HERO_CONSTELLATION_PARTS;
  let D = window.HERO_CONSTELLATION || null;
  try {
    if (!D && PARTS && PARTS.length) D = JSON.parse(PARTS.join(''));
    if (D) D.bin = D.bin.map(unpack);
  } catch (e) {
    D = null;
    console.warn('hero: geometry incomplete, showing the posters', e);
  }
  const TESTING = !/(^|\.)aidemos\.atmeta\.com$/.test(location.hostname);
  const RECORD =
    TESTING && (/[?&]record=1\b/.test(location.search) || !!window.__HERO_SEEK);
  const asset = (p) => (typeof ASSETS !== 'undefined' && ASSETS[p]) || p;
  const REDUCED =
    !RECORD &&
    !!(
      window.matchMedia &&
      matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  // patched for brain.three.js: optional layer mask (Set of "occ"|"dig"|"pts"|"lit")
  const LYR = (n) => !window.__HERO_LAYERS || window.__HERO_LAYERS.has(n);

  const HOLD = [1.5, 1.4, 1.4, 1.4, 1.6, 1.8, 1.9],
    MORPHS = [0.9, 0.75, 0.75, 0.75, 0.75, 0.75, 0.8],
    MORPH = 0.75,
    NF = 7;
  const START = [];
  let acc = 0;
  HOLD.forEach((h, k) => (START.push(acc), (acc += h + MORPHS[k])));
  const DUR = acc;
  const ENDH = START.map((s, k) => s + HOLD[k]);
  const INK = ['#5aa2ff', '#2fd3bb', '#a283f2', '#f472b6', '#fb9a50'];
  const STILL_T = START[6] + 1.2;

  const hex = (c) =>
    [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const ease = (x) =>
    x <= 0
      ? 0
      : x >= 1
        ? 1
        : x < 0.5
          ? 4 * x * x * x
          : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const wrap = (t) => ((t % DUR) + DUR) % DUR;

  function phase(t) {
    t = wrap(t);
    let k = NF - 1;
    for (let i = 0; i < NF; i++)
      if (t < START[i] + HOLD[i] + MORPHS[i]) {
        k = i;
        break;
      }
    const local = t - START[k];
    if (local < HOLD[k]) return { t, a: k, b: k, p: 1, ta: local, tb: local };
    const b = (k + 1) % NF,
      sb = b === 0 ? DUR : START[b];
    return {
      t,
      a: k,
      b,
      p: (local - HOLD[k]) / MORPHS[k],
      ta: local,
      tb: t - sb,
    };
  }

  const KEY_AZ = [-74, -38, -55, -80, -42, -22, -60],
    KEY_EL = [8, 13, 10, 6, 12, 18, 9];
  const KEY_T = START.map((s, k) => s + HOLD[k] / 2);
  function spline(keys, t) {
    let i = NF - 1;
    for (let k = 0; k < NF; k++)
      if (t >= KEY_T[k] && t < (k + 1 < NF ? KEY_T[k + 1] : KEY_T[0] + DUR))
        i = k;
    if (t < KEY_T[0]) ((i = NF - 1), (t += DUR));
    const t0 = KEY_T[i],
      t1 = i + 1 < NF ? KEY_T[i + 1] : KEY_T[0] + DUR;
    const u = (t - t0) / (t1 - t0),
      p0 = keys[(i + NF - 1) % NF],
      p1 = keys[i],
      p2 = keys[(i + 1) % NF],
      p3 = keys[(i + 2) % NF];
    const e = u * u * (3 - 2 * u);
    const cr =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * u +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
        (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    return 0.5 * cr + 0.5 * (p1 + (p2 - p1) * e);
  }
  function camera(t) {
    return {
      az: (spline(KEY_AZ, t) * Math.PI) / 180,
      el: (spline(KEY_EL, t) * Math.PI) / 180,
      b: 0,
    };
  }

  const BORE = (D && D.sites ? D.sites.bore : [0, -14, 122, 22, 175]).slice();
  BORE[4] = 136;
  function bore(t) {
    const s4 = START[4],
      d0 = 0.65,
      d1 = d0 + 0.35,
      d2 = HOLD[4];
    const u = t - s4,
      low = -72;
    const z =
      u < 0 || u > d2
        ? BORE[4]
        : u < d0
          ? BORE[4] + (low - BORE[4]) * ease(u / d0)
          : u < d1
            ? low
            : low + (BORE[4] - low) * ease((u - d1) / (d2 - d1));
    const scan =
      u < 0 ? BORE[4] + BORE[3] : u < d0 ? z + BORE[3] : low + BORE[3];
    const glass =
      u < -0.1 || u > d2
        ? 0
        : u < 0.2
          ? ease((u + 0.1) / 0.3)
          : u < d1
            ? 1
            : 1 - ease((u - d1) / (d2 - d1));
    const vox =
      u < 0 || u > d2 ? 0 : u < d1 ? 1 : 1 - ease((u - d1) / (d2 - d1 - 0.1));
    const ft = t - s4;
    const fon =
      u < -0.2 || u > d2 + MORPHS[4]
        ? 0
        : u < d2
          ? 1
          : 1 - ease((u - d2) / MORPHS[4]);
    return { z, top: scan, glass, vox, ft, fon };
  }
  function brainState(t) {
    const f0 = ENDH[5] + 0.35;
    const dim =
      0.3 *
      (t < ENDH[0]
        ? 0
        : t < START[1]
          ? ease((t - ENDH[0]) / MORPHS[0])
          : t < f0
            ? 1
            : t < ENDH[6]
              ? 1 - ease((t - f0) / 0.6)
              : 0);
    const ieeg =
      t > START[3] - 0.3 && t < ENDH[3] + MORPH
        ? ease((t - START[3] + 0.3) / 0.5) * (1 - ease((t - ENDH[3]) / MORPH))
        : 0;
    return { ieeg, dim, digits: 1 };
  }

  const ROLES = [
    0, 1, 2, 3, 10, 11, 12, 20, 21, 30, 31, 32, 33, 34, 40, 50, 51, 52, 53, 54,
    4, 5, 60, 61,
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

  const VS = `
precision highp float;
attribute vec3 aPA, aPB, aNA, aNB; attribute vec4 aMA, aMB, aR;
uniform mat4 uView, uProj; uniform vec3 uC; uniform float uProg, uTA, uTB, uT, uPx, uFocus, uDof, uMinPx, uSizeK, uGlyphPx, uGlyphMin;
uniform vec2 uNeck, uSwirl; uniform vec3 uBore; uniform float uVox; // bore centre z, scanned-above z, glass amount; voxel fade
uniform float uFade; // ch. 01 merge: the head dissolves (0..1)
uniform vec4 uCol[24]; uniform vec4 uAux[24]; uniform vec4 uGain[24];
varying vec4 vCol; varying float vShape, vSize, vSoft; varying vec2 vDig;
const float PI = 3.14159265, TL = ${DUR.toFixed(2)};
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float bandpass(float x, float w) { return exp(-x * x / (2.0 * w * w)); }
bool isBore(float r) { return r > 21.5 && r < 23.5; }
float signal(float ri, vec4 m, vec3 p, float lt) {
  if (ri > 3.5 && ri < 6.5) { // EEG: alpha-burst envelopes, posterior-dominant, travelling forward
    float ph = 6.2832 * 0.62 * lt - 0.05 * (p.y + 18.0);
    return smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(ph)) * (0.3 + 0.7 * (1.0 - m.y));
  }
  if (ri > 6.5 && ri < 8.5) return abs((m.y * 2.0 - 1.0) * sin(6.2832 * 0.6 * lt + 0.6)) * 1.3; // MEG: dipolar field
  if (ri > 8.5 && ri < 13.5) { // iEEG: sparse local high-frequency bursts
    float x = fract(lt * (0.8 + 1.6 * m.y) + m.w * 7.13);
    return (x < 0.16 ? sin(PI * x / 0.16) : 0.0) * (0.35 + 0.65 * m.y);
  }
  if (ri > 13.5 && ri < 14.5) return m.y * smoothstep(0.2, 1.4, lt); // fMRI voxels: slow BOLD
  if (ri > 14.5 && ri < 19.5) { // fNIRS
    if (ri > 18.5) { float x = fract(lt * 0.8 - m.y + m.w); x = min(x, 1.0 - x); return bandpass(x, 0.07) + 0.15 * (0.5 + 0.5 * sin(1.6 * lt + m.w * 6.28)); }
    return 0.5 + 0.5 * sin(1.4 * lt + m.w * 6.28);
  }
  return 0.0;
}
void main() {
  float D = 0.62;
  float u = clamp((uProg - aMB.z * (1.0 - D)) / D, 0.0, 1.0);
  float e = u < 0.5 ? 4.0 * u * u * u : 1.0 - pow(-2.0 * u + 2.0, 3.0) / 2.0;
  float ra = aMA.x, rb = aMB.x;
  vec3 A = aPA, B = aPB;
  if (isBore(ra)) A.z += uBore.x;
  if (isBore(rb)) B.z += uBore.x;
  vec3 P = mix(A, B, e);
  float L = length(B - A), bump = sin(PI * e);
  if (L > 0.3) {
    vec3 mid = 0.5 * (A + B) - uC;
    vec3 o = normalize(mid + vec3(0.0, 0.0, 1e-3));
    P += o * min(0.42 * L, 38.0) * (0.55 + 0.7 * aR.x) * bump;
    float ang = (uSwirl.x + (aR.y - 0.5) * uSwirl.y) * bump * smoothstep(4.0, 70.0, L);
    vec3 q = P - uC; float cs = cos(ang), sn = sin(ang);
    P = uC + vec3(cs * q.x - sn * q.y, sn * q.x + cs * q.y, q.z);
    P += vec3(sin(e * 5.0 + aR.x * 40.0), sin(e * 4.3 + aR.y * 40.0), sin(e * 5.7 + aR.z * 40.0)) * 2.6 * bump * smoothstep(2.0, 30.0, L);
  }
  float vis = 1.0; // ch. 01 merge: each point drifts outward a little and fades at its own moment
  if (uFade > 0.0) {
    float th = 0.15 + 0.7 * aR.z;
    vis = 1.0 - smoothstep(th - 0.15, th + 0.15, uFade);
    P += normalize(P - uC + vec3(1e-3)) * (5.0 + 9.0 * aR.x) * smoothstep(th - 0.2, th + 0.25, uFade);
  }
  float ec = smoothstep(0.15, 0.85, e);
  vec4 cA = uCol[int(ra + 0.5)], cB = uCol[int(rb + 0.5)];
  vec4 xA = uAux[int(ra + 0.5)], xB = uAux[int(rb + 0.5)];
  vec4 gA = uGain[int(ra + 0.5)], gB = uGain[int(rb + 0.5)];
  float hidA = (ra > 20.5 && ra < 21.5) ? 1.0 : 0.0, hidB = (rb > 20.5 && rb < 21.5) ? 1.0 : 0.0;
  if (hidA > 0.5 && hidB < 0.5) { cA.rgb = cB.rgb; xA = vec4(xB.xyz, xB.w); }
  if (hidB > 0.5 && hidA < 0.5) { cB.rgb = cA.rgb; xB = vec4(xA.xyz, xA.w); }
  float sA = signal(ra, aMA, A, uTA), sB = signal(rb, aMB, B, uTB);
  vec3 col = mix(cA.rgb, cB.rgb, ec);
  float alpha = mix(cA.a * (1.0 + gA.x * sA), cB.a * (1.0 + gB.x * sB), cB.a < 0.001 ? smoothstep(0.55, 1.0, e) : ec);
  float size = mix(xA.x * (1.0 + gA.y * sA), xB.x * (1.0 + gB.y * sB), ec);
  float shape = mix(xA.y, xB.y, step(0.5, ec));
  // fMRI voxels: brighter pink as BOLD rises; only where the bore has already passed
  float vA = (ra > 13.5 && ra < 14.5) ? 1.0 : 0.0, vB = (rb > 13.5 && rb < 14.5) ? 1.0 : 0.0;
  float act = mix(vA * sA, vB * sB, ec);
  col = mix(col, vec3(0.957, 0.447, 0.714), clamp(act, 0.0, 1.0));
  alpha *= mix(1.0, smoothstep(uBore.y - 6.0, uBore.y + 6.0, P.z) * uVox, mix(vA, vB, ec));
  // facing / silhouette
  vec4 V = uView * vec4(P, 1.0);
  vec3 N = normalize(mix(aNA, aNB, e) + vec3(1e-4));
  float f = dot(mat3(uView) * N, normalize(-V.xyz));
  float fac = mix(xA.z, xB.z, ec), rim = mix(xA.w, xB.w, ec);
  alpha *= 1.0 - fac * (1.0 - smoothstep(-0.3, 0.5, f));
  float rimT = pow(1.0 - abs(f), 3.0);
  alpha *= 1.0 + rim * rimT * (1.0 - abs(f));
  size *= 1.0 + 0.3 * rim * rimT;
  // the scalp: neck fade; glass above the bore (only the silhouette stays)
  float wsA = (ra < 0.5 || (ra > 19.5 && ra < 20.5)) ? 1.0 : 0.0, wsB = (rb < 0.5 || (rb > 19.5 && rb < 20.5)) ? 1.0 : 0.0;
  float ws = mix(wsA, wsB, ec);
  float nk = P.z - (uNeck.x + uNeck.y * P.y);
  alpha *= mix(1.0, smoothstep(2.0, 34.0, nk), ws);
  float glassW = uBore.z * smoothstep(uBore.y - 8.0, uBore.y + 8.0, P.z) * ws;
  alpha *= mix(1.0, 0.05 + 1.5 * rimT, glassW);
  col = mix(col, mix(col, vec3(1.0, 0.75, 0.88), 0.35), glassW);
  // digits (particles landed on the brain): calm flips
  float dg = 0.0, sq = 1.0;
  if (shape > 1.5) {
    float id = aR.w * 997.0, Nf = 4.0 + floor(aR.x * 6.0);
    float ph = uT / TL * Nf + aR.y; float k = floor(ph), fr = ph - k;
    float d1 = step(0.5, h11(id + mod(k, Nf) * 7.13 + 11.3)), d0 = step(0.5, h11(id + mod(k - 1.0, Nf) * 7.13 + 11.3));
    float uu = fr * (TL / Nf) / 0.13; dg = d1;
    if (d1 != d0 && uu < 1.0) { sq = abs(1.0 - 2.0 * uu); dg = uu < 0.5 ? d0 : d1; }
    float g = mix(aMA.y, aMB.y, step(0.5, ec));
    float gy = smoothstep(0.42, 0.62, g); // grey digits like the black digit brain (crowns bright, sulci dim)
    vec3 grey = mix(vec3(0.17, 0.20, 0.26), vec3(0.92, 0.945, 0.97), mix(0.2, 1.0, gy));
    float wd = mix((ra > 1.5 && ra < 2.5) ? 1.0 : 0.0, (rb > 1.5 && rb < 2.5) ? 1.0 : 0.0, step(0.5, ec));
    col = mix(col, grey, wd);
    alpha *= mix(1.0, smoothstep(0.1, 0.4, f) * mix(0.3, 0.85, gy), wd);
  }
  vDig = vec2(dg, sq);
  // depth: a soft fall-off behind the focal plane, depth of field by size and alpha
  float z = -V.z;
  alpha *= mix(1.0, 0.55, smoothstep(-40.0, 110.0, z - uFocus));
  float px = size * uPx / z * uSizeK;
  if (shape > 1.5) px = max(uGlyphPx * uPx / z, uGlyphMin) / 0.66;
  float dz = (z - uFocus) / uFocus;
  float coc = shape > 1.5 ? 0.0 : uDof * (0.6 * max(0.0, -dz - 0.03) + max(0.0, dz - 0.03));
  float ps = px + coc;
  alpha *= pow(px / ps, 1.6);
  if (ps < uMinPx) { alpha *= (ps * ps) / (uMinPx * uMinPx); ps = uMinPx; }
  vShape = shape;
  vSize = ps;
  vSoft = clamp(coc / ps, 0.0, 0.8);
  vCol = vec4(col, clamp(alpha * vis, 0.0, 1.0));
  gl_PointSize = ps;
  gl_Position = uProj * V;
  gl_Position.z -= 0.0015 * gl_Position.w; // a hair in front of the occluder
}`;
  const BOLD = `
uniform vec4 uFr[12]; uniform vec4 uFq[12]; uniform float uFt, uFon, uScan;
float hb(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec2 bold(vec3 p) {
  vec3 cell = floor(p / 4.5), vc = (cell + 0.5) * 4.5;
  float core = 0.0, halo = 0.0;
  for (int k = 0; k < 12; k++) {
    float u = uFt - uFr[k].w;
    if (u <= 0.0) continue;
    float e = (u * u / 0.49) * exp(2.0 - 2.0 * u / 0.7); // BOLD-like: up in ~0.7 s, slower down
    float R = uFq[k].x * (0.55 + 0.9 * smoothstep(0.0, 1.2, u)); // the patch spreads
    float a = uFq[k].y * e;
    float dd = length(vc - uFr[k].xyz);
    core = max(core, a * smoothstep(R, R * 0.12, dd));
    vec3 d2 = p - uFr[k].xyz;
    halo = max(halo, a * exp(-dot(d2, d2) / (2.0 * R * R * 1.15)));
  }
  core *= 0.88 + 0.24 * hb(cell);
  float reveal = smoothstep(uScan - 5.0, uScan + 5.0, vc.z) * uFon;
  return vec2(core, halo) * reveal;
}
vec3 boldCol(float core) { // three flat voxel levels: deep pink -> fMRI ink -> warm red-pink core
  float lv = floor(clamp((core - 0.22) / 0.24, 0.0, 2.99)) / 2.0;
  return lv < 0.25 ? vec3(0.62, 0.10, 0.40) : lv < 0.75 ? vec3(0.96, 0.36, 0.62) : vec3(1.0, 0.52, 0.52);
}`;
  const GLYPH = `
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float glyph(vec2 g, float digit) { // signed distance of an upright "0" or "1" (height 0.85), stroke 0.072
  if (digit < 0.5) return abs(rbox(g, vec2(0.225, 0.425), 0.2)) - 0.072;
  return min(min(seg(g, vec2(0.035, -0.425), vec2(0.035, 0.425)), seg(g, vec2(0.035, 0.425), vec2(-0.165, 0.285))), seg(g, vec2(-0.16, -0.425), vec2(0.23, -0.425))) - 0.072;
}`;
  const FS = `
precision mediump float;
varying vec4 vCol; varying float vShape, vSize, vSoft; varying vec2 vDig;
${GLYPH}
void main() {
  if (vShape > 1.5) {
    vec2 g = (gl_PointCoord - 0.5) * vec2(1.0, -1.0) / 0.78;
    g.y /= max(vDig.y, 0.05);
    float a = clamp(0.5 - glyph(g, vDig.x) * vSize * 0.78 * max(vDig.y, 0.35), 0.0, 1.0);
    if (a < 0.004) discard;
    gl_FragColor = vec4(vCol.rgb * vCol.a * a, vCol.a * a);
    return;
  }
  vec2 d = abs(gl_PointCoord * 2.0 - 1.0);
  float r = mix(length(d), pow(pow(d.x, 5.0) + pow(d.y, 5.0), 0.2), vShape);
  float aa = max(min(2.0 / vSize, 0.55), vSoft);
  float a = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (a <= 0.003) discard;
  float core = 1.0 + 0.25 * (1.0 - smoothstep(0.0, 0.6, r)) * (1.0 - vShape);
  gl_FragColor = vec4(vCol.rgb * vCol.a * a * core, vCol.a * a);
}`;
  const VS_DIG = `
precision highp float;
attribute vec3 aPos, aNrm; attribute vec2 aInfo; attribute vec4 aSeed;
uniform mat4 uView, uProj; uniform float uPx, uGlyph, uMinPx, uT, uCount, uDim, uIeeg, uBz, uDigits;
uniform vec4 uIe[6];
uniform vec4 uInk; uniform vec2 uPart; // ch. 01 merge: device ink (rgb, amount); this brain's share (k of 5, amount)
${BOLD}
varying vec4 vCol; varying vec4 vInv; varying vec3 vGlyph; varying float vSize;
const float TL = ${DUR.toFixed(2)};
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 p = aPos;
  vec4 V = uView * vec4(p, 1.0);
  vec3 n = normalize(mat3(uView) * aNrm);
  vec3 vd = normalize(-V.xyz);
  float facing = dot(n, vd);
  float z = -V.z;
  // ---- device activity on the digits: iEEG bursts near the grid, fMRI voxels where the bore has passed ----
  float aI = 0.0;
  if (uIeeg > 0.0) for (int k = 0; k < 6; k++) {
    float x = fract(uT * 0.85 + uIe[k].w);
    float env = x < 0.22 ? sin(3.14159 * x / 0.22) : 0.0;
    vec3 dd = p - uIe[k].xyz; aI = max(aI, uIeeg * env * exp(-dot(dd, dd) / 300.0));
  }
  vec2 bo = bold(p);
  float aF = step(0.2, bo.x), lv = bo.x;
  // ---- colour: grey digits on the black brain (crowns bright, sulci dim and smaller) ----
  float gyr = smoothstep(0.42, 0.62, aInfo.x);
  vec3 L = normalize(vec3(-0.45, 0.55, 0.70));
  float lam = max(dot(n, L), 0.0);
  float fog = smoothstep(-100.0, 60.0, uBz - z); // the far side recedes
  float shade = (0.72 + 0.28 * lam) * (0.48 + 0.52 * fog);
  float lum = mix(0.2, 1.0, gyr) * shade * (1.0 - uDim);
  if (aInfo.y > 0.5) lum *= 0.85;
  vec3 col = mix(vec3(0.17, 0.20, 0.26), vec3(0.92, 0.945, 0.97), lum);
  float alpha = mix(0.26, 0.95, lum);
  vec3 cI = vec3(0.635, 0.514, 0.949), cF = vec3(0.957, 0.447, 0.714);
  float A = smoothstep(0.05, 0.5, aI);
  col = mix(col, cI * mix(0.7, 1.15, gyr), A);
  col = mix(col, boldCol(bo.x), aF);
  col = mix(col, vec3(0.98, 0.45, 0.68), clamp(bo.y * 1.6, 0.0, 0.95) * (1.0 - aF));
  alpha = mix(alpha, 1.0, max(max(A, aF), clamp(bo.y * 1.3, 0.0, 1.0) * 0.85));
  if (uInk.w > 0.0) { // the digits light in the device's ink (crowns bright, sulci deep)
    float il = mix(0.3, 1.0, gyr) * shade;
    vec3 ic = mix(uInk.rgb * (0.4 + 0.8 * il), mix(uInk.rgb, vec3(1.0), 0.3), 0.5 * smoothstep(0.8, 1.0, il));
    col = mix(col, ic, uInk.w);
    alpha = mix(alpha, mix(0.6, 1.0, il), uInk.w);
  }
  if (uPart.y > 0.0) alpha *= mix(1.0, abs(floor(h11(aSeed.z * 613.0 + 5.1) * 5.0) - uPart.x) < 0.5 ? 1.0 : 0.0, uPart.y);
  alpha *= smoothstep(0.10, 0.40, facing) * uDigits;
  alpha *= 1.0 - smoothstep(uCount * 0.82, uCount, aSeed.w * 20000.0); // density follows the zoom (FPS prefix)
  // ---- flips: calm base clock, faster under activity ----
  float id = aSeed.z * 997.0;
  bool fast = max(A, max(aF, bo.y)) > 0.1 + 0.55 * aSeed.y;
  float Nf = fast ? (40.0 + floor(aSeed.x * 40.0)) : (4.0 + floor(aSeed.x * 6.0));
  float ph = uT / TL * Nf + aSeed.y; float k = floor(ph); float fr = ph - k;
  float salt = fast ? 53.7 : 11.3;
  float d1 = step(0.5, h11(id + mod(k, Nf) * 7.13 + salt)), d0 = step(0.5, h11(id + mod(k - 1.0, Nf) * 7.13 + salt));
  float fd = fast ? 0.055 : 0.13; float uu = fr * (TL / Nf) / fd; float sq = 1.0; float dg = d1;
  if (d1 != d0 && uu < 1.0) { sq = abs(1.0 - 2.0 * uu); dg = uu < 0.5 ? d0 : d1; }
  // ---- glyph frame: printed on the local surface plane (40 %), upright on screen ----
  vec3 v3 = vec3(0.0, 1.0, 0.0) - n * n.y; float lv3 = length(v3); v3 = lv3 > 1e-3 ? v3 / lv3 : vec3(0.0, 0.0, 1.0); vec3 u3 = cross(v3, n);
  mat2 M = mat2(mix(vec2(1.0, 0.0), u3.xy, 0.4), mix(vec2(0.0, 1.0), v3.xy, 0.4));
  float det = M[0][0] * M[1][1] - M[1][0] * M[0][1]; det = sign(det + 1e-6) * max(abs(det), 0.12);
  float size = mix(0.62, 1.0, gyr) * (1.0 + 0.25 * max(A, aF) + 0.15 * clamp(bo.y, 0.0, 1.0));
  float H = max(uGlyph * uPx / z * size, uMinPx);
  alpha *= smoothstep(1.6, 2.6, 0.6 * length(M[0]) * H / (uMinPx / 5.0));
  vInv = vec4(M[1][1], -M[1][0], -M[0][1], M[0][0]) / (det * H);
  float ex = 0.36 * abs(M[0][0]) + 0.58 * abs(M[1][0]), ey = 0.36 * abs(M[0][1]) + 0.58 * abs(M[1][1]);
  vSize = 2.0 * max(ex, ey) * H + 2.0;
  vGlyph = vec3(dg, sq, H);
  vCol = vec4(col, alpha);
  if (alpha < 0.01) vSize = 0.0;
  gl_PointSize = vSize;
  gl_Position = uProj * V;
  gl_Position.z -= 0.001 * gl_Position.w;
}`;
  const FS_DIG = `
precision highp float;
varying vec4 vCol; varying vec4 vInv; varying vec3 vGlyph; varying float vSize;
${GLYPH}
void main() {
  vec2 o = (gl_PointCoord - 0.5) * vSize; o.y = -o.y;
  vec2 g = vec2(dot(vInv.xy, o), dot(vInv.zw, o));
  float sq = max(vGlyph.y, 0.05); g.y /= sq;
  if (abs(g.x) > 0.42 || abs(g.y) > 0.6) discard;
  float a = clamp(0.5 - glyph(g, vGlyph.x) * vGlyph.z * max(sq, 0.35), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb, 1.0) * (vCol.a * a);
}`;
  const VS_FLY = `
precision highp float;
attribute vec3 aPos, aNrm; attribute vec2 aInfo; attribute vec4 aSeed;
uniform mat4 uView, uProj; uniform float uT, uF, uK, uBow, uBz, uPxU;
uniform vec3 uSrc, uDst, uInk; uniform vec2 uCanvas, uCount, uGlyph, uMinPx;
varying vec4 vCol; varying vec4 vInv; varying vec3 vGlyph; varying float vSize;
const float TL = ${DUR.toFixed(2)}, PI = 3.14159265;
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main() {
  vec4 V = uView * vec4(aPos, 1.0);
  vec4 C = uProj * V;
  vec3 ndc = C.xyz / C.w;
  vec3 n = normalize(mat3(uView) * aNrm);
  float facing = dot(n, normalize(-V.xyz));
  float z = -V.z;
  // ---- the journey: a staggered start, smootherstep; a slight outward bow
  float delay = 0.05 * h11(aSeed.z * 977.0 + 1.7) + 0.05 * (2.0 - abs(uK - 2.0)); // each brain glides as one soft cloud
  float u = clamp((uF - delay) / 0.84, 0.0, 1.0);
  float e = u * u * u * (u * (6.0 * u - 15.0) + 10.0);
  float fly = sin(PI * e);
  vec2 q0 = uSrc.xy + ndc.xy * 0.5 * uSrc.z, q1 = uDst.xy + ndc.xy * 0.5 * uDst.z, dq = q1 - q0;
  vec2 side = vec2(-dq.y, dq.x) * -sign(dq.x + 1e-3);
  vec2 q = mix(q0, q1, e) + side * uBow * (0.9 + 0.2 * aSeed.y) * fly;
  // ---- colour: the device ink as in VS_DIG (crowns bright, sulci deep), a little lighter on the way
  float gyr = smoothstep(0.42, 0.62, aInfo.x);
  vec3 L = normalize(vec3(-0.45, 0.55, 0.70));
  float shade = (0.72 + 0.28 * max(dot(n, L), 0.0)) * (0.48 + 0.52 * smoothstep(-100.0, 60.0, uBz - z));
  float il = mix(0.3, 1.0, gyr) * shade;
  vec3 col = mix(uInk * (0.4 + 0.8 * il), mix(uInk, vec3(1.0), 0.3), 0.5 * smoothstep(0.8, 1.0, il));
  float alpha = mix(0.6, 1.0, il);
  col = mix(col, mix(uInk, vec3(1.0), 0.25), 0.4 * fly);
  float own = abs(floor(h11(aSeed.z * 613.0 + 5.1) * 5.0) - uK) < 0.5 ? 1.0 : 0.0;
  alpha *= mix(1.0, own, smoothstep(0.0, 0.25, u)); // each brain sends its fifth, the rest fade where they are
  alpha *= smoothstep(0.10, 0.40, facing);
  float cnt = mix(uCount.x, uCount.y, e);
  alpha *= 1.0 - smoothstep(cnt * 0.82, cnt, aSeed.w * 20000.0);
  // ---- the glyph (as VS_DIG): calm flips, printed on the surface plane, upright on screen
  float id = aSeed.z * 997.0, Nf = 4.0 + floor(aSeed.x * 6.0);
  float ph = uT / TL * Nf + aSeed.y; float k = floor(ph); float fr = ph - k;
  float d1 = step(0.5, h11(id + mod(k, Nf) * 7.13 + 11.3)), d0 = step(0.5, h11(id + mod(k - 1.0, Nf) * 7.13 + 11.3));
  float uu = fr * (TL / Nf) / 0.13; float sq = 1.0; float dg = d1;
  if (d1 != d0 && uu < 1.0) { sq = abs(1.0 - 2.0 * uu); dg = uu < 0.5 ? d0 : d1; }
  vec3 v3 = vec3(0.0, 1.0, 0.0) - n * n.y; float lv3 = length(v3); v3 = lv3 > 1e-3 ? v3 / lv3 : vec3(0.0, 0.0, 1.0); vec3 u3 = cross(v3, n);
  mat2 M = mat2(mix(vec2(1.0, 0.0), u3.xy, 0.4), mix(vec2(0.0, 1.0), v3.xy, 0.4));
  float det = M[0][0] * M[1][1] - M[1][0] * M[0][1]; det = sign(det + 1e-6) * max(abs(det), 0.12);
  float minPx = mix(uMinPx.x, uMinPx.y, e);
  float H = max(mix(uGlyph.x, uGlyph.y, e) * uPxU * mix(uSrc.z, uDst.z, e) / z * mix(0.62, 1.0, gyr), minPx);
  alpha *= smoothstep(1.6, 2.6, 0.6 * length(M[0]) * H / (minPx / 5.0));
  vInv = vec4(M[1][1], -M[1][0], -M[0][1], M[0][0]) / (det * H);
  float ex = 0.36 * abs(M[0][0]) + 0.58 * abs(M[1][0]), ey = 0.36 * abs(M[0][1]) + 0.58 * abs(M[1][1]);
  vSize = 2.0 * max(ex, ey) * H + 2.0;
  vGlyph = vec3(dg, sq, H);
  vCol = vec4(col, clamp(alpha, 0.0, 1.0));
  if (alpha < 0.01) vSize = 0.0;
  gl_PointSize = vSize;
  bool rest = u <= 0.0 || u >= 1.0;
  gl_Position = vec4(q / uCanvas * 2.0 - 1.0, rest ? ndc.z - 0.001 : -0.999, 1.0);
}`;
  const VS_OCC = `attribute vec3 p, n; uniform mat4 uView, uProj; varying vec3 vN, vV, vP;
void main() { vec4 V = uView * vec4(p, 1.0); vV = V.xyz; vN = mat3(uView) * n; vP = p; gl_Position = uProj * V; }`;
  const FS_OCC = `precision highp float;
varying vec3 vN, vV, vP;
${BOLD}
void main() {
  vec3 N = normalize(vN), V = normalize(-vV);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float dif = max(dot(N, L), 0.0);
  vec2 bo = bold(vP);
  vec3 col = vec3(0.0);
  if (bo.x + bo.y > 0.003) {
    col = mix(col, boldCol(bo.x) * (0.75 + 0.25 * dif) * 0.45, step(0.22, bo.x) * 0.8);
    col += vec3(0.85, 0.18, 0.45) * bo.y * 0.32 * 0.8;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

  const VS_LIT = `
precision highp float;
attribute vec3 aPos, aNrm; attribute vec4 aK;
uniform mat4 uView, uProj; uniform float uPx, uL, uOn, uMinPx, uSizeK;
varying vec4 vCol; varying float vKind, vSize;
const float PER = 0.9, TRAVEL = 0.48;
void main() {
  vec4 V = uView * vec4(aPos, 1.0);
  float z = -V.z;
  float facing = dot(normalize(mat3(uView) * aNrm), normalize(-V.xyz));
  float e = uL - aK.z;
  float u = e < 0.0 ? 9.0 : mod(e, PER); // seconds since this source last fired
  float h = u / TRAVEL;                  // the light's front along the path: 0 at the source, 1 at the detector
  float kind = aK.x, s = aK.y, a, size;
  vec3 col;
  if (kind < 0.5) {
    float d = h - s;
    float tail = d >= 0.0 ? exp(-d / 0.3) : 0.0;
    float head = exp(-d * d / (2.0 * 0.03 * 0.03));
    float gone = h > 1.0 ? exp(-(h - 1.0) / 0.18) : 1.0;
    float I = (0.85 * tail + 0.6 * head) * gone;
    col = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.86, 0.62), clamp(head * gone, 0.0, 1.0));
    a = 0.13 + 0.87 * clamp(I, 0.0, 1.0);
    size = 1.25 + 0.5 * tail * gone + 1.8 * head * gone;
  } else if (kind < 1.5) {
    float f = u < 0.05 ? u / 0.05 : exp(-(u - 0.05) / 0.2);
    col = vec3(1.0, 0.5, 0.16);
    a = 0.2 + 0.8 * f;
    size = 8.0 + 13.0 * f;
  } else {
    float w = u - TRAVEL;
    float f = w < 0.0 ? 0.0 : w < 0.05 ? w / 0.05 : exp(-(w - 0.05) / 0.26);
    col = vec3(1.0, 0.82, 0.6);
    a = 0.85 * f;
    size = 5.0 + 8.0 * f;
  }
  a *= uOn * smoothstep(-0.1, 0.35, facing);
  float px = size * uPx / z * uSizeK;
  if (px < uMinPx) { a *= px * px / (uMinPx * uMinPx); px = uMinPx; }
  vKind = kind;
  vSize = px;
  vCol = vec4(col, clamp(a, 0.0, 1.0));
  gl_PointSize = a < 0.004 ? 0.0 : px;
  gl_Position = uProj * V;
  gl_Position.z -= 0.003 * gl_Position.w; // the light dips toward the cortex: keep it in front of the occluder
}`;
  const FS_LIT = `
precision mediump float;
varying vec4 vCol; varying float vKind, vSize;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  if (r > 1.0) discard;
  float a = vKind < 0.5 ? 1.0 - smoothstep(max(0.2, 1.0 - 3.0 / vSize), 1.0, r) // a soft dot
                        : exp(-r * r * 6.0) + 0.9 * exp(-r * r * 60.0);         // a glow with a hot core
  vec3 c = vKind < 0.5 ? vCol.rgb : mix(vCol.rgb, vec3(1.0, 0.96, 0.9), exp(-r * r * 40.0));
  gl_FragColor = vec4(c * vCol.a * a, 0.0);
}`;

  function heroState(t) {
    const ph = phase(t);
    t = ph.t;
    const s5 = START[5],
      on =
        t < s5 - 0.25
          ? 0
          : t < s5 + 0.1
            ? ease((t - s5 + 0.25) / 0.35)
            : t < ENDH[5]
              ? 1
              : 1 - ease((t - ENDH[5]) / 0.3);
    return {
      ph,
      t,
      cam: camera(t),
      bo: bore(t),
      bs: brainState(t),
      light: { on, L: t - s5 },
    };
  }

  function createRenderer(canvas, look = {}, ctx = {}) {
    let gl = null;
    const A0 = ctx.alpha ? 0 : 1;
    try {
      gl =
        D &&
        canvas.getContext('webgl', {
          alpha: !!ctx.alpha,
          antialias: false,
          depth: true,
          preserveDrawingBuffer: RECORD,
          powerPreference: 'high-performance',
        });
    } catch (e) {
      gl = null;
    }
    if (!gl) return null;
    const raw = (i) => D.bin[i].slice(0);
    const N = D.N,
      Q = D.q;
    const compact = new Float32Array(64).fill(0);
    ROLES.forEach((r, i) => (compact[r] = i));
    const mrand = (seed) => () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    function program(vs, fs) {
      const p = gl.createProgram();
      [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ].forEach(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(p));
      const u = {},
        a = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
        u[n] = gl.getUniformLocation(p, n);
      }
      for (
        let i = 0;
        i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
        i++
      ) {
        const n = gl.getActiveAttrib(p, i).name;
        a[n] = gl.getAttribLocation(p, n);
      }
      return { p, u, a };
    }
    const mk = (arr, target = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, arr, gl.STATIC_DRAW);
      return b;
    };
    function lightPaths(L) {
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
      const pos = [],
        nrm = [],
        k = [];
      const put = (P, n, kind, s, off) => (
        pos.push(...P),
        nrm.push(...n),
        k.push(kind, s, off, 0)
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
      return {
        pos: mk(new Float32Array(pos)),
        nrm: mk(new Float32Array(nrm)),
        k: mk(new Float32Array(k)),
        n: k.length / 4,
      };
    }
    let PP, PD, PO, PL, PF;
    const bufs = [];
    let rbuf, DIG, OCC, LIT, nirs;
    try {
      PP = program(VS, FS);
      PD = program(VS_DIG, FS_DIG);
      PO = program(VS_OCC, FS_OCC);
      PL = program(VS_LIT, FS_LIT);
      if (ctx.fly) PF = program(VS_FLY, FS_DIG);
      const home = new Int16Array(raw(D.home)),
        homeN = new Int8Array(raw(D.homeN));
      D.forms.forEach((F) => {
        const role = new Uint8Array(raw(F.role)),
          prm = new Uint8Array(raw(F.param)),
          sig = new Uint8Array(raw(F.sig)),
          del = new Uint8Array(raw(F.delay)),
          mv = new Uint8Array(raw(F.mv)),
          site = new Int16Array(raw(F.site)),
          siteN = new Int8Array(raw(F.siteN));
        const pos = new Float32Array(N * 3),
          nrm = new Float32Array(N * 3),
          meta = new Float32Array(N * 4);
        let k = 0;
        for (let i = 0; i < N; i++) {
          const moved = (mv[i >> 3] >> (7 - (i & 7))) & 1;
          for (let c = 0; c < 3; c++) {
            pos[i * 3 + c] = (moved ? site[k * 3 + c] : home[i * 3 + c]) / Q;
            nrm[i * 3 + c] =
              (moved ? siteN[k * 3 + c] : homeN[i * 3 + c]) / 127;
          }
          if (moved) k++;
          meta[i * 4] =
            compact[F.name === 'mix' && role[i] === 0 ? 5 : role[i]];
          meta[i * 4 + 1] = prm[i] / 255;
          meta[i * 4 + 2] = del[i] / 255;
          meta[i * 4 + 3] = sig[i] / 255;
        }
        bufs.push({ pos: mk(pos), nrm: mk(nrm), meta: mk(meta) });
        if (F.name === 'fNIRS') nirs = { role, prm, sig, pos, nrm };
      });
      LIT = lightPaths(nirs);
      const r = mrand(0x9e3779b9),
        rr = new Float32Array(N * 4);
      for (let i = 0; i < rr.length; i++) rr[i] = r();
      rbuf = mk(rr);
      const G = D.dig,
        gp = new Int16Array(raw(G.pos)),
        gn = new Int8Array(raw(G.nrm)),
        gi = new Uint8Array(raw(G.info));
      const pos = new Float32Array(G.n * 3),
        nrm = new Float32Array(G.n * 3),
        info = new Float32Array(G.n * 2),
        seed = new Float32Array(G.n * 4),
        r2 = mrand(20261208);
      for (let i = 0; i < G.n * 3; i++)
        ((pos[i] = gp[i] / Q), (nrm[i] = gn[i] / 127));
      for (let i = 0; i < G.n; i++) {
        info[i * 2] = gi[i * 2] / 255;
        info[i * 2 + 1] = gi[i * 2 + 1];
        seed[i * 4] = r2();
        seed[i * 4 + 1] = r2();
        seed[i * 4 + 2] = r2();
        seed[i * 4 + 3] = i / 20000;
      }
      DIG = {
        n: G.n,
        pos: mk(pos),
        nrm: mk(nrm),
        info: mk(info),
        seed: mk(seed),
        rad: G.rad,
      };
      const ov = new Int16Array(raw(D.occ.v)),
        of = new Uint16Array(raw(D.occ.f));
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
      OCC = {
        v: mk(vp),
        nrm: mk(vn),
        f: mk(of, gl.ELEMENT_ARRAY_BUFFER),
        n: of.length,
      };
    } catch (e) {
      console.warn('hero: WebGL setup failed', e);
      return null;
    }
    const col = new Float32Array(4 * ROLES.length),
      aux = new Float32Array(4 * ROLES.length),
      sg = new Float32Array(4 * ROLES.length);
    ROLES.forEach((r, i) => {
      const L = LOOK[r].slice();
      if (look.sensors && r >= 10 && r !== 54) L[2] *= look.sensors;
      if (look.scalp && (r === 0 || r === 4)) L[1] *= look.scalp;
      const c = hex(L[0]);
      col.set([c[0], c[1], c[2], L[1]], i * 4);
      aux.set([L[2], L[3], L[4], L[5]], i * 4);
      sg.set([L[6], L[7], 0, 0], i * 4);
    });
    gl.useProgram(PP.p);
    gl.uniform4fv(PP.u.uCol, col);
    gl.uniform4fv(PP.u.uAux, aux);
    gl.uniform4fv(PP.u.uGain, sg);
    gl.uniform3f(PP.u.uC, D.centre[0], D.centre[1], D.centre[2]);
    gl.uniform2f(PP.u.uNeck, D.neck[0], D.neck[1]);
    gl.useProgram(PD.p);
    const ie = new Float32Array(24),
      fr = new Float32Array(48),
      fq = new Float32Array(48);
    D.sites.ieeg.forEach((p, k) =>
      ie.set([p[0], p[1], p[2], (k * 0.37) % 1], k * 4)
    );
    D.sites.fmri
      .slice(0, 12)
      .forEach(
        (b, k) => (
          fr.set([b[0], b[1], b[2], b[5]], k * 4),
          fq.set([b[3], b[4], 0, 0], k * 4)
        )
      );
    gl.uniform4fv(PD.u.uIe, ie);
    gl.uniform4fv(PD.u.uFr, fr);
    gl.uniform4fv(PD.u.uFq, fq);
    gl.useProgram(PO.p);
    gl.uniform4fv(PO.u.uFr, fr);
    gl.uniform4fv(PO.u.uFq, fq);
    const maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;

    const FRAME = [
        D.frame[0],
        D.frame[1],
        D.frame[2] + 0.1 * D.frame[3],
        D.frame[3],
      ],
      BRAIN = D.brain
        ? [D.brain[0], D.brain[1], D.brain[2] + 0.07 * D.brain[3], D.brain[3]]
        : D.frame,
      FOV = (24 * Math.PI) / 180;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const norm = (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    function look(eye, tgt) {
      const f = norm(sub(tgt, eye)),
        s = norm(cross(f, [0, 0, 1])),
        u = cross(s, f);
      return new Float32Array([
        s[0],
        u[0],
        -f[0],
        0,
        s[1],
        u[1],
        -f[1],
        0,
        s[2],
        u[2],
        -f[2],
        0,
        -dot(s, eye),
        -dot(u, eye),
        dot(f, eye),
        1,
      ]);
    }
    function digitCount(pxPerMm, dpr) {
      const want = (6.6 * dpr) / pxPerMm;
      const R = DIG.rad;
      if (want >= R[0][1]) return R[0][0];
      for (let i = 1; i < R.length; i++)
        if (want >= R[i][1]) {
          const [c0, r0] = R[i - 1],
            [c1, r1] = R[i];
          return c0 + ((c1 - c0) * (r0 - want)) / (r0 - r1);
        }
      return R[R.length - 1][0];
    }

    function bindPoints(ph) {
      const a = bufs[ph.a],
        b = bufs[ph.b];
      const bind = (loc, buf, n) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
      };
      bind(PP.a.aPA, a.pos, 3);
      bind(PP.a.aPB, b.pos, 3);
      bind(PP.a.aNA, a.nrm, 3);
      bind(PP.a.aNB, b.nrm, 3);
      bind(PP.a.aMA, a.meta, 4);
      bind(PP.a.aMB, b.meta, 4);
      bind(PP.a.aR, rbuf, 4);
    }
    function camFor(cam, vp) {
      const W = vp.w,
        H = vp.h,
        labelPx = vp.labelPx || 0;
      const side = Math.min(W, H - labelPx),
        tanh = Math.tan(FOV / 2);
      const tgt = FRAME.map((v, i) => v + (BRAIN[i] - v) * cam.b);
      const radius =
        (FRAME[3] + (BRAIN[3] * 1.04 - FRAME[3]) * cam.b) * (vp.zoom || 1);
      const dist = radius / (tanh * (side / H) * 0.94);
      const eye = [
        tgt[0] + dist * Math.sin(cam.az) * Math.cos(cam.el),
        tgt[1] + dist * Math.cos(cam.az) * Math.cos(cam.el),
        tgt[2] + dist * Math.sin(cam.el),
      ];
      const f = 1 / tanh,
        near = 150,
        far = 1800,
        shiftY = -labelPx / H;
      const proj = new Float32Array([
        f / (W / H),
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        0,
        shiftY,
        (far + near) / (near - far),
        -1,
        0,
        0,
        (2 * far * near) / (near - far),
        0,
      ]);
      return {
        side,
        radius,
        dist,
        eye,
        view: look(eye, tgt),
        proj,
        uPx: 0.5 * H * f,
      };
    }
    function render(S, vp) {
      const { ph, cam, bo, bs } = S,
        t = S.t,
        W = vp.w,
        H = vp.h,
        dpr = vp.dpr,
        sizeK = vp.sizeK || 1,
        glyphK = vp.glyphK || 1;
      const { side, radius, dist, eye, view, proj, uPx } = camFor(cam, vp);
      gl.viewport(vp.x, vp.y, W, H);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(vp.x, vp.y, W, H);
      const pass = vp.pass || 0;
      if (pass !== 2 && LYR('occ')) {
        if (!vp.noClear) {
          gl.clearColor(0, 0, 0, A0);
          gl.clearDepth(1);
          gl.depthMask(true);
          gl.colorMask(true, true, true, true);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        }
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.BLEND);
        gl.useProgram(PO.p);
        gl.uniformMatrix4fv(PO.u.uView, false, view);
        gl.uniformMatrix4fv(PO.u.uProj, false, proj);
        gl.uniform1f(PO.u.uFt, bo.ft);
        gl.uniform1f(PO.u.uFon, bo.fon);
        gl.uniform1f(PO.u.uScan, bo.top);
        for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
        for (const [name, buf, n] of [
          ['p', OCC.v, 3],
          ['n', OCC.nrm, 3],
        ]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(PO.a[name]);
          gl.vertexAttribPointer(PO.a[name], n, gl.FLOAT, false, 0, 0);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, OCC.f);
        gl.drawElements(gl.TRIANGLES, OCC.n, gl.UNSIGNED_SHORT, 0);
        for (const name of ['p', 'n']) gl.disableVertexAttribArray(PO.a[name]);
      }
      if (pass === 1)
        return (gl.disable(gl.DEPTH_TEST), gl.disable(gl.SCISSOR_TEST));
      if (pass === 2)
        for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      const brainDist = Math.hypot(
        eye[0] - BRAIN[0],
        eye[1] - BRAIN[1],
        eye[2] - BRAIN[2]
      );
      const count = digitCount(uPx / brainDist, dpr * glyphK);
      const glyphMm =
        DIG.rad[0][1] * Math.sqrt(DIG.rad[0][0] / Math.max(count, 1)) * 0.84;
      if (LYR('dig')) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(PD.p);
        const u = PD.u;
        gl.uniformMatrix4fv(u.uView, false, view);
        gl.uniformMatrix4fv(u.uProj, false, proj);
        gl.uniform1f(u.uPx, uPx);
        gl.uniform1f(u.uGlyph, glyphMm);
        gl.uniform1f(u.uMinPx, 5 * dpr * glyphK);
        gl.uniform1f(u.uT, t);
        gl.uniform1f(u.uCount, count);
        gl.uniform1f(u.uDim, bs.dim);
        gl.uniform1f(u.uDigits, bs.digits);
        gl.uniform1f(u.uIeeg, bs.ieeg);
        gl.uniform1f(u.uFt, bo.ft);
        gl.uniform1f(u.uFon, bo.fon);
        gl.uniform1f(u.uScan, bo.top);
        gl.uniform1f(u.uBz, brainDist);
        gl.uniform4fv(u.uInk, S.ink || [0, 0, 0, 0]);
        gl.uniform2fv(u.uPart, S.part || [0, 0]);
        for (const [name, buf, n] of [
          ['aPos', DIG.pos, 3],
          ['aNrm', DIG.nrm, 3],
          ['aInfo', DIG.info, 2],
          ['aSeed', DIG.seed, 4],
        ]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(PD.a[name]);
          gl.vertexAttribPointer(PD.a[name], n, gl.FLOAT, false, 0, 0);
        }
        if (bs.digits > 0.002)
          gl.drawArrays(gl.POINTS, 0, Math.min(DIG.n, Math.ceil(count)));
        for (const name of ['aPos', 'aNrm', 'aInfo', 'aSeed'])
          gl.disableVertexAttribArray(PD.a[name]);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(PP.p);
      bindPoints(ph);
      const v = PP.u;
      gl.uniformMatrix4fv(v.uView, false, view);
      gl.uniformMatrix4fv(v.uProj, false, proj);
      gl.uniform1f(v.uProg, ph.p);
      gl.uniform2fv(
        v.uSwirl,
        ph.b === 6
          ? [0.9, 0.3]
          : ph.a === 0 && ph.b === 1
            ? [-0.7, 0.35]
            : [0, 1.0]
      );
      gl.uniform1f(v.uVox, bo.vox);
      gl.uniform1f(v.uTA, ph.ta);
      gl.uniform1f(v.uTB, ph.tb);
      gl.uniform1f(v.uT, t);
      gl.uniform1f(v.uPx, uPx);
      gl.uniform1f(v.uFocus, dist - 0.4 * radius);
      gl.uniform1f(v.uDof, 14.0 * dpr * (side / (760 * dpr)));
      gl.uniform1f(v.uMinPx, Math.min(maxPt, dpr < 1.5 ? 1.35 : 1.25 * dpr));
      gl.uniform1f(v.uSizeK, (1 + 0.4 * clamp(2 - dpr, 0, 1)) * sizeK);
      gl.uniform1f(v.uGlyphPx, glyphMm);
      gl.uniform1f(v.uGlyphMin, 5 * dpr * glyphK);
      gl.uniform3f(v.uBore, bo.z, bo.top, bo.glass);
      gl.uniform1f(v.uFade, S.fade || 0);
      if (LYR('pts') && (S.fade || 0) < 0.999) gl.drawArrays(gl.POINTS, 0, N);
      const on = S.light.on;
      if (on > 0.002 && LYR('lit')) {
        for (const name of ['aPA', 'aPB', 'aNA', 'aNB', 'aMA', 'aMB', 'aR'])
          gl.disableVertexAttribArray(PP.a[name]);
        gl.useProgram(PL.p);
        const w = PL.u;
        gl.uniformMatrix4fv(w.uView, false, view);
        gl.uniformMatrix4fv(w.uProj, false, proj);
        gl.uniform1f(w.uPx, uPx);
        gl.uniform1f(w.uL, S.light.L);
        gl.uniform1f(w.uOn, on);
        gl.uniform1f(w.uMinPx, Math.min(maxPt, dpr < 1.5 ? 1.35 : 1.25 * dpr));
        gl.uniform1f(w.uSizeK, (1 + 0.4 * clamp(2 - dpr, 0, 1)) * sizeK);
        for (const [name, buf, n] of [
          ['aPos', LIT.pos, 3],
          ['aNrm', LIT.nrm, 3],
          ['aK', LIT.k, 4],
        ]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(PL.a[name]);
          gl.vertexAttribPointer(PL.a[name], n, gl.FLOAT, false, 0, 0);
        }
        gl.drawArrays(gl.POINTS, 0, LIT.n);
        for (const name of ['aPos', 'aNrm', 'aK'])
          gl.disableVertexAttribArray(PL.a[name]);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
    }
    function fly(items, F, W, H, dpr, gk) {
      gl.colorMask(false, false, false, false);
      for (const it of items)
        render(it.S, {
          x: it.src.x,
          y: it.src.y,
          w: it.src.s,
          h: it.src.s,
          dpr,
          pass: 1,
          noClear: true,
        });
      render(items[0].S, {
        x: items[0].dst.x,
        y: items[0].dst.y,
        w: items[0].dst.s,
        h: items[0].dst.s,
        dpr,
        pass: 1,
        noClear: true,
      });
      gl.colorMask(true, true, true, true);
      const c = camFor(items[0].S.cam, { w: 1, h: 1 }),
        bd = Math.hypot(
          c.eye[0] - BRAIN[0],
          c.eye[1] - BRAIN[1],
          c.eye[2] - BRAIN[2]
        ),
        cnt = (s, k) => digitCount((c.uPx * s) / bd, dpr * k),
        mm = (n) =>
          DIG.rad[0][1] * Math.sqrt(DIG.rad[0][0] / Math.max(n, 1)) * 0.84;
      gl.viewport(0, 0, W, H);
      gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(PF.p);
      const u = PF.u;
      for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
      for (const [name, buf, n] of [
        ['aPos', DIG.pos, 3],
        ['aNrm', DIG.nrm, 3],
        ['aInfo', DIG.info, 2],
        ['aSeed', DIG.seed, 4],
      ]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(PF.a[name]);
        gl.vertexAttribPointer(PF.a[name], n, gl.FLOAT, false, 0, 0);
      }
      gl.uniformMatrix4fv(u.uView, false, c.view);
      gl.uniformMatrix4fv(u.uProj, false, c.proj);
      gl.uniform1f(u.uBz, bd);
      gl.uniform1f(u.uPxU, c.uPx);
      gl.uniform1f(u.uBow, 0.06);
      gl.uniform2f(u.uCanvas, W, H);
      gl.uniform2f(u.uMinPx, 5 * dpr * gk[0], 5 * dpr * gk[1]);
      items.forEach((it, k) => {
        const n0 = cnt(it.src.s, gk[0]),
          n1 = cnt(it.dst.s, gk[1]);
        gl.uniform1f(u.uT, it.S.t);
        gl.uniform1f(u.uK, k);
        gl.uniform3f(
          u.uSrc,
          it.src.x + it.src.s / 2,
          it.src.y + it.src.s / 2,
          it.src.s
        );
        gl.uniform3f(
          u.uDst,
          it.dst.x + it.dst.s / 2,
          it.dst.y + it.dst.s / 2,
          it.dst.s
        );
        gl.uniform3fv(u.uInk, it.S.ink.slice(0, 3));
        gl.uniform2f(u.uCount, n0, n1);
        gl.uniform2f(u.uGlyph, mm(n0), mm(n1));
        gl.uniform1f(u.uF, F);
        gl.drawArrays(
          gl.POINTS,
          0,
          Math.min(DIG.n, Math.ceil(Math.max(n0, n1)))
        );
      });
      for (const name of ['aPos', 'aNrm', 'aInfo', 'aSeed'])
        gl.disableVertexAttribArray(PF.a[name]);
      gl.disable(gl.DEPTH_TEST);
    }
    function clear(W, H) {
      gl.viewport(0, 0, W, H);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, A0);
      gl.clearDepth(1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
    return { gl, render, clear, fly };
  }

  function mountHero(mount) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    mount.appendChild(canvas);
    let img = null;
    function fallback() {
      mount.classList.add('hero-stage--still');
      img = document.createElement('img');
      img.src = asset('assets/hero_constellation/poster.webp');
      img.alt = '';
      if (canvas.parentNode) mount.replaceChild(img, canvas);
      else mount.appendChild(img);
      if (RECORD)
        window.__hero = { ready: true, duration: DUR, seek: () => {} };
    }
    let R = createRenderer(canvas);
    if (!R) return fallback();
    const gl = R.gl;
    let W = 1,
      H = 1,
      dpr = 1,
      stilled = false;
    function resize() {
      const r = mount.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * dpr)),
        h = Math.max(1, Math.round(r.height * dpr));
      if (w !== W || h !== H) {
        W = canvas.width = w;
        H = canvas.height = h;
        return true;
      }
      return false;
    }
    let dead = false;
    function draw(t) {
      if (dead) return;
      const S = heroState(stilled ? STILL_T : t);
      R.render(S, {
        x: 0,
        y: 0,
        w: W,
        h: H,
        dpr,
        labelPx: Math.min(H * 0.12, 56 * dpr),
      });
    }

    resize();
    if (RECORD) {
      draw(0);
      window.__hero = mount.__hero = {
        ready: true,
        duration: DUR,
        seek(t) {
          resize();
          draw(t);
          gl.finish();
        },
      };
      return;
    }
    if (REDUCED) {
      const still = () => (resize(), draw(STILL_T));
      still();
      new ResizeObserver(still).observe(mount);
      return;
    }
    let visible = true,
      onscreen = true,
      clock = 0,
      last = 0,
      raf = 0;
    let gov = null;
    const governor = () =>
      gov ||
      (window.FrameGovernor &&
        (gov = FrameGovernor(
          'hero',
          Math.min(2, window.devicePixelRatio || 1),
          () => (
            (stilled = true),
            cancelAnimationFrame(raf),
            (raf = 0),
            draw(clock)
          ),
          Math.min(2, window.devicePixelRatio || 1)
        )));
    const loop = (now) => {
      raf = 0;
      if (!(visible && onscreen) || stilled) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      if (governor()) gov.frame(now, !last);
      last = now;
      clock = (clock + dt) % DUR;
      draw(clock);
      raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (visible && onscreen && !raf && !dead && !stilled) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };
    new ResizeObserver(() => {
      if (resize()) draw(clock);
    }).observe(mount);
    new IntersectionObserver((es) =>
      es.forEach((e) => ((onscreen = e.isIntersecting), kick()))
    ).observe(mount);
    document.addEventListener(
      'visibilitychange',
      () => ((visible = !document.hidden), kick())
    );
    canvas.addEventListener(
      'webglcontextlost',
      (e) => (
        e.preventDefault(),
        cancelAnimationFrame(raf),
        (raf = 0),
        (dead = true),
        fallback()
      )
    );
    canvas.addEventListener('webglcontextrestored', () => {
      const r = createRenderer(canvas);
      if (!r) return;
      R = r;
      if (img && img.parentNode) mount.replaceChild(canvas, img);
      img = null;
      mount.classList.remove('hero-stage--still');
      dead = false;
      draw(clock);
      kick();
    });
    draw(0);
    mount.classList.add('is-live');
    kick();
  }

  const TAU = 2 * Math.PI,
    DEV_AZ = -66,
    DEV_EL = 9,
    DEV_STILL_T = 1.0,
    DEV_POSTER = 'assets/hero_constellation/devices.webp';
  function deviceState(k, t, o, mg = { d: 0, ink: 0, b: 0, m: 0, own: 0 }) {
    const f = k + 1,
      lt = t % 600,
      bo = bore(-1),
      q = 1 - mg.d;
    if (k === 3)
      Object.assign(bo, {
        z: -72,
        top: -72 + BORE[3],
        glass: o.glass,
        vox: q,
        ft: 0.7 * (t % 7),
        fon: q,
      });
    const az0 = o.az + 4 * o.sway * Math.sin((TAU * t) / 19),
      el0 = o.el + 1.5 * o.sway * Math.sin((TAU * t) / 23),
      az =
        az0 +
        (o.az + 4 * o.sway * Math.sin((TAU * t) / 19 + 1.3 * k) - az0) *
          (1 - mg.m),
      el =
        el0 +
        (o.el + 1.5 * o.sway * Math.sin((TAU * t) / 23 + k) - el0) * (1 - mg.m),
      bs = brainState(START[f] + HOLD[f] / 2);
    bs.digits *= o.digits;
    bs.ieeg *= q;
    bs.dim *= 1 - mg.ink;
    return {
      ph: { t: START[f], a: f, b: f, p: 1, ta: lt, tb: lt },
      t: wrap(t),
      cam: { az: (az * Math.PI) / 180, el: (el * Math.PI) / 180, b: mg.b },
      bo,
      bs,
      light: { on: k === 4 ? q * q : 0, L: 0.55 * lt },
      fade: mg.d,
      ink: [...hex(INK[k]), mg.ink],
      part: [k, mg.own],
    };
  }
  function mountDevices(el, opts) {
    const o = {
        az: DEV_AZ,
        el: DEV_EL,
        sway: 1,
        zoom: 1.14,
        sizeK: 0,
        glyphK: 0.6,
        digits: 1,
        glass: 1,
        ...opts,
      },
      slots = [...el.querySelectorAll('[data-dev]')],
      block = el.parentElement,
      wrap = block && block.parentElement,
      stage = block && block.querySelector('.devices-stage'),
      name = stage && stage.querySelector('.devices-name'),
      MERGE =
        'merge' in el.dataset &&
        !REDUCED &&
        !!stage &&
        wrap.classList.contains('devices-merge'),
      captions = [...el.querySelectorAll('.dev > b, .dev > span')];
    const canvas = document.createElement('canvas');
    canvas.className = 'devices-gl';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    function poster() {
      el.classList.add('devices--still');
      canvas.remove();
      if (MERGE) (wrap.classList.remove('is-merge'), (stage.style.height = ''));
      captions.forEach((c) => (c.style.opacity = ''));
      const src = asset(DEV_POSTER);
      slots.forEach(
        (s) => (
          (s.style.backgroundImage = `url("${src}")`),
          (s.style.backgroundPosition = `${25 * s.dataset.dev}% 0`)
        )
      );
      if (RECORD) window.__devices = { ready: true, seek: () => {} };
    }
    let R = createRenderer(canvas, o.look, { alpha: MERGE, fly: MERGE });
    if (!R) return poster();
    let W = 0,
      H = 0,
      vps = [],
      big = null,
      mk = { fc: 0, D: 1 };
    if (MERGE) wrap.classList.add('is-merge');
    function layoutMerge() {
      const vh = window.innerHeight,
        cw = Math.min(el.clientWidth, 672),
        nw = Math.round(clamp(0.55 * cw, 230, 360)),
        nh = (nw * 77.3) / 1000,
        side = Math.round(Math.min(0.94 * cw, 0.42 * vh, 400));
      stage.style.height = `${Math.round(0.9 * side + nh + 8)}px`;
      big = { side, off: 0 };
      if (name)
        ((name.style.width = `${nw}px`),
          (name.style.top = `${Math.round(0.9 * side)}px`));
      const br = block.getBoundingClientRect(),
        fr = el.getBoundingClientRect(),
        sr = stage.getBoundingClientRect();
      mk = {
        fc: (fr.top + fr.bottom) / 2 - br.top,
        D: sr.top + side / 2 - (fr.top + fr.bottom) / 2,
      };
      canvas.style.top = '0px';
      canvas.style.height = `${Math.round(sr.bottom - fr.top)}px`;
      canvas.style.left = `${-Math.round(fr.left)}px`;
      canvas.style.width = `${document.documentElement.clientWidth}px`;
    }
    function progress() {
      const vh = window.innerHeight,
        fc = block.getBoundingClientRect().top + mk.fc;
      return clamp((0.62 * vh - fc) / (mk.D + 0.12 * vh), 0, 1);
    }
    let dead = false,
      stilled = false;
    function layout() {
      if (dead) return;
      if (MERGE) layoutMerge();
      const r = canvas.getBoundingClientRect(),
        dpr = Math.min(2, window.devicePixelRatio || 1),
        K = [
          o.sizeK || 1.8 * clamp(210 / slots[0].clientWidth, 1, 1.25),
          o.glyphK,
        ];
      const w = Math.max(1, Math.round(r.width * dpr)),
        h = Math.max(1, Math.round(r.height * dpr));
      if (w !== W || h !== H) ((W = canvas.width = w), (H = canvas.height = h));
      vps = slots.map((s) => {
        const q = s.getBoundingClientRect(),
          x = Math.round((q.left - r.left) * dpr),
          y = Math.round((q.top - r.top) * dpr),
          vw = Math.round(q.width * dpr),
          vh = Math.round(q.height * dpr);
        return {
          k: +s.dataset.dev,
          x,
          y: H - y - vh,
          w: vw,
          h: vh,
          dpr,
          labelPx: 0,
          zoom: o.zoom,
          sizeK: K[0],
          glyphK: K[1],
        };
      });
      if (big) {
        const q = stage.getBoundingClientRect(),
          sd = Math.round(big.side * dpr);
        big.sq = {
          x: Math.round((q.left - r.left + q.width / 2) * dpr - sd / 2),
          y: Math.round(H - (q.top - r.top + big.off) * dpr - sd),
          s: sd,
        };
      }
    }
    let lastP = -1;
    function draw(t, p) {
      if (dead) return;
      if (stilled) t = DEV_STILL_T;
      R.clear(W, H);
      if (!MERGE) {
        for (const v of vps)
          if (v.w > 1 && v.h > 1) R.render(deviceState(v.k, t, o), v);
        return;
      }
      if (p === undefined) p = progress();
      const ph = (a, b) => clamp((p - a) / (b - a), 0, 1),
        b = ease(ph(0.04, 0.28)),
        mg = {
          d: ease(ph(0, 0.26)),
          ink: ease(ph(0.02, 0.26)),
          b,
          m: b,
          own: 0,
        },
        F = ph(0.3, 0.96);
      if (p !== lastP) {
        const a = 1 - ease(ph(0, 0.18)),
          n = ease(ph(0.78, 0.98));
        captions.forEach((c) => (c.style.opacity = a < 1 ? a.toFixed(3) : ''));
        if (name)
          ((name.style.opacity = n.toFixed(3)),
            (name.style.transform = `translate(-50%, ${(8 * (1 - n)).toFixed(1)}px)`));
        lastP = p;
      }
      const list = vps
        .filter((v) => v.w > 1 && v.h > 1)
        .map((v) => {
          const h = Math.round(v.h + (v.w - v.h) * b);
          return [
            deviceState(v.k, t, o, mg),
            {
              ...v,
              y: Math.round(v.y + (v.h - h) / 2),
              h,
              zoom: v.zoom + (1 - v.zoom) * b,
            },
          ];
        });
      if (F <= 0) {
        for (const [S, vp] of list) R.render(S, vp);
        return;
      }
      R.fly(
        list.map(([S, vp]) => ({
          S,
          src: { x: vp.x, y: vp.y, s: vp.w },
          dst: big.sq,
        })),
        F,
        W,
        H,
        list[0][1].dpr,
        [o.glyphK, 0.85]
      );
    }
    layout();
    if (RECORD) {
      draw(0);
      window.__devices = {
        ready: true,
        seek: (t, p) => (layout(), draw(t, p), R.gl.finish()),
      };
      return;
    }
    if (REDUCED) {
      const still = () => (layout(), draw(DEV_STILL_T));
      still();
      new ResizeObserver(still).observe(el);
      return;
    }
    let visible = true,
      onscreen = false,
      clock = 0,
      last = 0,
      raf = 0;
    let gov = null;
    const governor = () =>
      gov ||
      (window.FrameGovernor &&
        (gov = FrameGovernor(
          'devices',
          Math.min(2, window.devicePixelRatio || 1),
          () => ((stilled = true), draw(clock)),
          Math.min(2, window.devicePixelRatio || 1)
        )));
    const loop = (now) => {
      raf = 0;
      if (!(visible && onscreen)) return;
      clock += last ? Math.min(0.1, (now - last) / 1000) : 0;
      if (!stilled && governor()) gov.frame(now, !last);
      last = now;
      if (!stilled) draw(clock);
      else if (MERGE && progress() !== lastP) draw(clock);
      if (!stilled || MERGE) raf = requestAnimationFrame(loop);
    };
    const kick = () =>
      visible &&
      onscreen &&
      !raf &&
      !dead &&
      ((last = 0), (raf = requestAnimationFrame(loop)));
    new ResizeObserver(() => (layout(), draw(clock))).observe(el);
    if (MERGE) window.addEventListener('resize', () => (layout(), draw(clock)));
    new IntersectionObserver((es) =>
      es.forEach((e) => ((onscreen = e.isIntersecting), kick()))
    ).observe(MERGE ? block : el);
    document.addEventListener(
      'visibilitychange',
      () => ((visible = !document.hidden), kick())
    );
    canvas.addEventListener(
      'webglcontextlost',
      (e) => (
        e.preventDefault(),
        cancelAnimationFrame(raf),
        (raf = 0),
        (dead = true),
        poster()
      )
    );
    canvas.addEventListener('webglcontextrestored', () => {
      const r = createRenderer(canvas, o.look, { alpha: MERGE, fly: MERGE });
      if (!r) return;
      R = r;
      el.classList.remove('devices--still');
      slots.forEach(
        (s) => (
          (s.style.backgroundImage = ''),
          (s.style.backgroundPosition = '')
        )
      );
      el.prepend(canvas);
      if (MERGE) wrap.classList.add('is-merge');
      dead = false;
      lastP = -1;
      layout();
      draw(clock);
      kick();
    });
    draw(0);
  }

  if (TESTING)
    window.HeroConstellation = { mount: mountHero, devices: mountDevices };
  const stage = document.getElementById('hero-stage');
  if (stage) mountHero(stage);
  document.querySelectorAll('[data-devices]').forEach((el) => mountDevices(el));
})();
