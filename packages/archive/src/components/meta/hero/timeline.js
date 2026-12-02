// ---- timeline (ported from references/hero.js) ----
export const HOLD = [1.5, 1.4, 1.4, 1.4, 1.6, 1.8, 1.9],
  MORPHS = [0.9, 0.75, 0.75, 0.75, 0.75, 0.75, 0.8];
const START = [];
let acc = 0;
HOLD.forEach((h, k) => (START.push(acc), (acc += h + MORPHS[k])));
export const DUR = acc;
export { START };

export const NF = 7,
  MORPH = 0.75,
  STILL_T = START[6] + 1.2;
const KEY_AZ = [-74, -38, -55, -80, -42, -22, -60],
  KEY_EL = [8, 13, 10, 6, 12, 18, 9];
const KEY_T = START.map((s, k) => s + HOLD[k] / 2);

export const hex = (c) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ease = (x) =>
  x <= 0
    ? 0
    : x >= 1
      ? 1
      : x < 0.5
        ? 4 * x * x * x
        : 1 - Math.pow(-2 * x + 2, 3) / 2;
const wrap = (t) => ((t % DUR) + DUR) % DUR;

export function phase(t) {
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

// export const camera = (t) => ({
//   az: (spline(KEY_AZ, t) * Math.PI) / 180,
//   el: (spline(KEY_EL, t) * Math.PI) / 180,
//   b: 0,
// });

// stop spline

export const camera = () => ({
  az: (-35 * Math.PI) / 180,
  el: (10 * Math.PI) / 180,
  b: 0,
});

export function makeBore(D) {
  const BORE = (D.sites ? D.sites.bore : [0, -14, 122, 22, 175]).slice();
  BORE[4] = 136;
  const s4 = START[4];
  return (t) => {
    const d0 = 0.65,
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
  };
}

export function brainState(t) {
  const f0 = START[5] + HOLD[5] + 0.35;
  const dim =
    0.3 *
    (t < START[0] + HOLD[0]
      ? 0
      : t < START[1]
        ? ease((t - (START[0] + HOLD[0])) / MORPHS[0])
        : t < f0
          ? 1
          : t < START[6] + HOLD[6]
            ? 1 - ease((t - f0) / 0.6)
            : 0);
  const ieeg =
    t > START[3] - 0.3 && t < START[3] + HOLD[3] + MORPH
      ? ease((t - START[3] + 0.3) / 0.5) *
        (1 - ease((t - (START[3] + HOLD[3])) / MORPH))
      : 0;
  return { ieeg, dim, digits: 1 };
}

export function heroState(t, bore) {
  const ph = phase(t);
  t = ph.t;
  const s5 = START[5],
    on =
      t < s5 - 0.25
        ? 0
        : t < s5 + 0.1
          ? ease((t - s5 + 0.25) / 0.35)
          : t < START[5] + HOLD[5]
            ? 1
            : 1 - ease((t - (START[5] + HOLD[5])) / 0.3);
  return {
    ph,
    t,
    cam: camera(t),
    bo: bore(t),
    bs: brainState(t),
    light: { on, L: t - s5 },
  };
}

export function digitCount(pxPerMm, dpr, rad) {
  const want = (6.6 * dpr) / pxPerMm;
  if (want >= rad[0][1]) return rad[0][0];
  for (let i = 1; i < rad.length; i++)
    if (want >= rad[i][1]) {
      const [c0, r0] = rad[i - 1],
        [c1, r1] = rad[i];
      return c0 + ((c1 - c0) * (r0 - want)) / (r0 - r1);
    }
  return rad[rad.length - 1][0];
}

// ---- camera projection (ported camFor) ----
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

export function makeCamFor(FRAME, BRAIN) {
  const FOV = (24 * Math.PI) / 180,
    tanh = Math.tan(FOV / 2);
  return (cam, vp) => {
    const w = vp.w,
      h = vp.h,
      labelPx = vp.labelPx || 0;
    const side = Math.min(w, h - labelPx),
      radius = FRAME[3] + (BRAIN[3] * 1.04 - FRAME[3]) * cam.b,
      dist = radius / (tanh * (side / h) * 0.94);
    const tgt = FRAME.map((v, i) => v + (BRAIN[i] - v) * cam.b),
      eye = [
        tgt[0] + dist * Math.sin(cam.az) * Math.cos(cam.el),
        tgt[1] + dist * Math.cos(cam.az) * Math.cos(cam.el),
        tgt[2] + dist * Math.sin(cam.el),
      ];
    const f = 1 / tanh,
      near = 150,
      far = 1800,
      shiftY = -labelPx / h;
    const proj = new Float32Array([
      f / (w / h),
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
      uPx: 0.5 * h * f,
    };
  };
}
