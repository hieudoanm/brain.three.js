export interface ColormapTable {
  /** 256 entries × RGBA float32, row-major */
  rgba: Float32Array;
  name: string;
  source: string;
}

type Rgb = [number, number, number];

function hex(value: string): Rgb {
  const v = value.replace('#', '');
  return [
    parseInt(v.slice(0, 2), 16) / 255,
    parseInt(v.slice(2, 4), 16) / 255,
    parseInt(v.slice(4, 6), 16) / 255,
  ];
}

const STOPS: Record<string, Rgb[]> = {
  coolwarm: ['#3b4cc0', '#8093f1', '#dddddd', '#f4987a', '#b40426'].map(hex),
  viridis: [
    '#440154',
    '#482878',
    '#3f4788',
    '#31688e',
    '#26828e',
    '#1f9e89',
    '#35b779',
    '#6ece58',
    '#b5de2b',
    '#fde725',
  ].map(hex),
  plasma: [
    '#0d0887',
    '#46039f',
    '#5601a4',
    '#6a00a8',
    '#8f0da4',
    '#b12a90',
    '#cc4778',
    '#e16462',
    '#f2844b',
    '#fca636',
    '#fcce25',
  ].map(hex),
  greys: ['#ffffff', '#f0f0f0', '#bdbdbd', '#636363', '#000000'].map(hex),
  gray: ['#000000', '#ffffff'].map(hex),
  grey: ['#000000', '#ffffff'].map(hex),
};

function makeTable(name: string, stops: Rgb[]): ColormapTable {
  const rgba = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * (stops.length - 1);
    const i0 = Math.floor(x);
    const i1 = Math.min(i0 + 1, stops.length - 1);
    const f = x - i0;
    for (let c = 0; c < 3; c++) {
      rgba[i * 4 + c] = stops[i0]![c]! * (1 - f) + stops[i1]![c]! * f;
    }
    rgba[i * 4 + 3] = 1;
  }
  return { rgba, name, source: 'brain.three.js builtin' };
}

const tables = new Map<string, ColormapTable>();

export function availableColormaps(): string[] {
  return Object.keys(STOPS);
}

/** Load one of the small built-in colormaps. */
export async function loadColormap(name: string): Promise<ColormapTable> {
  const key = name.toLowerCase();
  const canonical = key === 'greys' ? 'greys' : key;
  const stops = STOPS[canonical];
  if (!stops) {
    throw new Error(
      `brain.three.js: unknown colormap "${name}". ` +
        `Available: ${Object.keys(STOPS).join(', ')}`
    );
  }
  let table = tables.get(canonical);
  if (!table) {
    table = makeTable(canonical, stops);
    tables.set(canonical, table);
  }
  return table;
}

/** Sample a colormap table at t in [0,1] with linear interpolation. */
export function sampleColormap(
  table: ColormapTable,
  t: number,
  out: Float32Array,
  off: number
): void {
  const x = Math.min(Math.max(t, 0), 1) * 255;
  const i0 = Math.floor(x);
  const i1 = Math.min(i0 + 1, 255);
  const f = x - i0;
  const a = i0 * 4;
  const b = i1 * 4;
  for (let c = 0; c < 4; c++) {
    out[off + c] = table.rgba[a + c]! * (1 - f) + table.rgba[b + c]! * f;
  }
}
