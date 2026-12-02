// Types + loaders for the FlyWire neuron explorer data.
// Files are produced by packages/data/process.py into public/data/.

export interface NeuronRecord {
  id: string;
  idx: number;
  offset: number;
  count: number;
  cx: number;
  cy: number;
  cz: number;
  pre: number;
  post: number;
  region: string | null;
  nt: string | null;
}

export interface NeuronMeta {
  version: number;
  source: string;
  neurons_total: number;
  bbox: { min: number[]; max: number[] };
  regions: string[];
  nts: string[];
  neurons: NeuronRecord[];
}

export interface OverviewNeuron {
  pos: Float32Array; // xyz per neuron
  pre: Uint32Array;
  post: Uint32Array;
  region: Uint8Array; // index into meta.regions, 255 = none
  nt: Uint8Array; // index into meta.nts, 255 = none
  ids: string[];
  idhash: Uint32Array; // stable per-neuron color seed
}

export function hashID(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h >>> 0;
}

export interface NeuronCloud {
  pos: Float32Array; // decoded xyz per point
  // point i belongs to record r where offset <= i < offset+count
}

const DATA_BASE =
  process.env.NODE_ENV === 'production' ? '/brain.three.js/data' : '/data';

const OVERVIEW_STRIDE = 32;

function decodeOverview(
  overviewRaw: ArrayBuffer,
  meta: NeuronMeta
): OverviewNeuron {
  const n = meta.neurons_total;
  // scratch buffers sized n; compacted to `w` below (some centroids are NaN)
  const pos = new Float32Array(n * 3);
  const pre = new Uint32Array(n);
  const post = new Uint32Array(n);
  const region = new Uint8Array(n);
  const nt = new Uint8Array(n);
  const idhash = new Uint32Array(n);
  const ids: string[] = [];
  const dv = new DataView(overviewRaw);
  let w = 0;
  for (let i = 0; i < n; i++) {
    const o = i * OVERVIEW_STRIDE;
    const x = dv.getFloat32(o + 8, true);
    const y = dv.getFloat32(o + 12, true);
    const z = dv.getFloat32(o + 16, true);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      continue; // neurons with no synapses have NaN centroids — skip them
    }
    const idStr = dv.getBigInt64(o, true).toString();
    ids.push(idStr);
    idhash[w] = hashID(idStr);
    pos[w * 3] = x;
    pos[w * 3 + 1] = y;
    pos[w * 3 + 2] = z;
    pre[w] = dv.getUint32(o + 20, true);
    post[w] = dv.getUint32(o + 24, true);
    region[w] = dv.getUint8(o + 28);
    nt[w] = dv.getUint8(o + 29);
    w++;
  }

  return {
    pos: pos.slice(0, w * 3),
    pre: pre.slice(0, w),
    post: post.slice(0, w),
    region: region.slice(0, w),
    nt: nt.slice(0, w),
    ids,
    idhash: idhash.slice(0, w),
  };
}

// Overview only (metadata + centroids) — skips the heavy neurons.bin cloud.
export async function loadOverview(): Promise<{
  meta: NeuronMeta;
  overview: OverviewNeuron;
}> {
  const [metaRes, overviewBuf] = await Promise.all([
    fetch(`${DATA_BASE}/neurons.json`),
    fetch(`${DATA_BASE}/overview.bin`),
  ]);
  if (!metaRes.ok || !overviewBuf.ok) {
    throw new Error('failed to load neuron data');
  }
  const meta = (await metaRes.json()) as NeuronMeta;
  return {
    meta,
    overview: decodeOverview(await overviewBuf.arrayBuffer(), meta),
  };
}

export async function loadNeuronData(): Promise<{
  meta: NeuronMeta;
  overview: OverviewNeuron;
  cloud: NeuronCloud;
}> {
  const [metaRes, overviewBuf, cloudBuf] = await Promise.all([
    fetch(`${DATA_BASE}/neurons.json`),
    fetch(`${DATA_BASE}/overview.bin`),
    fetch(`${DATA_BASE}/neurons.bin`),
  ]);
  if (!metaRes.ok || !overviewBuf.ok || !cloudBuf.ok) {
    throw new Error('failed to load neuron data');
  }
  const meta = (await metaRes.json()) as NeuronMeta;
  const overviewRaw = await overviewBuf.arrayBuffer();
  const cloudRaw = await cloudBuf.arrayBuffer();

  const overview = decodeOverview(overviewRaw, meta);

  // decode u16-quantized cloud positions back to world coords
  const u16 = new Uint16Array(cloudRaw);
  const npts = u16.length / 3;
  const pos3 = new Float32Array(npts * 3);
  const [bx0, by0, bz0] = meta.bbox.min;
  const [bx1, by1, bz1] = meta.bbox.max;
  const sx = bx1 - bx0 || 1;
  const sy = by1 - by0 || 1;
  const sz = bz1 - bz0 || 1;
  for (let i = 0; i < npts; i++) {
    pos3[i * 3] = bx0 + (u16[i * 3] / 65535) * sx;
    pos3[i * 3 + 1] = by0 + (u16[i * 3 + 1] / 65535) * sy;
    pos3[i * 3 + 2] = bz0 + (u16[i * 3 + 2] / 65535) * sz;
  }

  return { meta, overview, cloud: { pos: pos3 } };
}

// Deterministic palettes — region colors by golden-angle hue, NT colors fixed.
export const NT_COLORS: Record<string, [number, number, number]> = {
  Ach: [0.98, 0.75, 0.2],
  GABA: [0.35, 0.6, 1.0],
  Glut: [1.0, 0.45, 0.3],
  Oct: [1.0, 0.55, 0.85],
  Ser: [0.4, 0.9, 0.55],
  DA: [0.7, 0.45, 1.0],
};

const GOLDEN = 0.6180339887498949;

export function regionColor(i: number): [number, number, number] {
  const h = (i * GOLDEN) % 1;
  const s = 0.55 + ((i * 7) % 10) / 40; // 0.55–0.775
  const l = 0.55 + ((i * 3) % 10) / 50; // 0.55–0.75
  return hsl(h, s, l);
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

export function countColor(t: number): [number, number, number] {
  // blue -> cyan -> yellow -> red heat over log-count
  const x = Math.min(1, Math.max(0, t));
  if (x < 0.33) return lerp3([0.15, 0.35, 0.9], [0.2, 0.8, 0.9], x / 0.33);
  if (x < 0.66)
    return lerp3([0.2, 0.8, 0.9], [0.95, 0.85, 0.2], (x - 0.33) / 0.33);
  return lerp3([0.95, 0.85, 0.2], [0.95, 0.2, 0.15], (x - 0.66) / 0.34);
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}
