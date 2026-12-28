import type { ColormapTable } from './colormaps';
import { sampleColormap } from './colormaps';

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a?: number;
}

/** Parse '#rgb'/'#rrggbb'/'rgb(...)' or use [r,g,b] floats 0-1 / 0-255 ints. */
export function parseColor(
  color:
    Rgba | string | [number, number, number] | [number, number, number, number]
): [number, number, number, number] {
  if (typeof color !== 'string') {
    if (Array.isArray(color)) {
      const [r, g, b, a] = color;
      const scale = Math.max(r!, g!, b!) > 1 ? 1 / 255 : 1;
      const alpha = a === undefined ? 1 : a > 1 ? a / 255 : a;
      return [r! * scale, g! * scale, b! * scale, alpha];
    }
    return [color.r, color.g, color.b, color.a ?? 1];
  }
  const s = color.trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    const v =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex;
    return [
      parseInt(v.slice(0, 2), 16) / 255,
      parseInt(v.slice(2, 4), 16) / 255,
      parseInt(v.slice(4, 6), 16) / 255,
      1,
    ];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1]!.split(',').map((x) => parseFloat(x));
    const scale = parts.some((x) => x > 1) ? 1 / 255 : 1;
    return [
      parts[0]! * scale,
      parts[1]! * scale,
      parts[2]! * scale,
      parts[3] ?? 1,
    ];
  }
  // CSS named colours ('black', 'steelblue', ...) and other CSS colour
  // syntax — resolved through the browser's own parser, like matplotlib.
  const css = cssColorToRgba(s);
  if (css) return css;
  throw new Error(`brain.three.js: cannot parse color "${color}"`);
}

let colorCtx: CanvasRenderingContext2D | null = null;

function cssColorToRgba(s: string): [number, number, number, number] | null {
  if (typeof document === 'undefined') return null;
  colorCtx ??= document.createElement('canvas').getContext('2d');
  if (!colorCtx) return null;
  colorCtx.fillStyle = '#000000';
  colorCtx.fillStyle = s;
  const v = colorCtx.fillStyle;
  if (typeof v !== 'string' || v === '#000000') {
    // unchanged -> not a valid CSS colour (or it really is black)
    if (s.toLowerCase() !== 'black' && s !== '#000' && s !== '#000000') {
      return null;
    }
  }
  if (v.startsWith('#')) {
    const hex = v.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex;
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
      1,
    ];
  }
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1]!.split(',').map((x) => parseFloat(x));
    return [parts[0]! / 255, parts[1]! / 255, parts[2]! / 255, parts[3] ?? 1];
  }
  return null;
}

/**
 * Map per-vertex scalar values to RGBA vertex colours.
 * NaN -> nanColor. Values outside [vmin,vmax] are clamped.
 */
export function valuesToColors(
  values: Float64Array,
  vmin: number,
  vmax: number,
  cmap: ColormapTable,
  nanColor: [number, number, number, number]
): Float32Array {
  const n = values.length;
  const out = new Float32Array(n * 4);
  const range = vmax - vmin;
  const tmp = new Float32Array(4);
  for (let i = 0; i < n; i++) {
    const v = values[i]!;
    const off = i * 4;
    if (Number.isNaN(v)) {
      out[off] = nanColor[0];
      out[off + 1] = nanColor[1];
      out[off + 2] = nanColor[2];
      out[off + 3] = nanColor[3];
      continue;
    }
    const t = range === 0 ? 0 : (v - vmin) / range;
    sampleColormap(cmap, t, tmp, 0);
    out[off] = tmp[0]!;
    out[off + 1] = tmp[1]!;
    out[off + 2] = tmp[2]!;
    out[off + 3] = tmp[3]! * nanColor[3];
  }
  return out;
}

/**
 * Categorical mapping: per-vertex label ids -> dense LUT colours.
 * `lutColors` is indexed by label id; index 0 is replaced by nanColor
 * (mirrors `_lut_colors[0] = to_rgba(nan_color)`).
 */
export function labelsToColors(
  labels: Float64Array,
  lutColors: [number, number, number][],
  nanColor: [number, number, number, number]
): Float32Array {
  const n = labels.length;
  const out = new Float32Array(n * 4);
  const maxIdx = lutColors.length - 1;
  for (let i = 0; i < n; i++) {
    const lab = labels[i]!;
    const off = i * 4;
    if (Number.isNaN(lab)) {
      out[off] = nanColor[0];
      out[off + 1] = nanColor[1];
      out[off + 2] = nanColor[2];
      out[off + 3] = nanColor[3];
      continue;
    }
    // VTK lookup tables truncate toward zero; dilated (non-integer) label
    // values land on the lower region's colour, as in Python.
    const idx = Math.min(maxIdx, Math.max(0, Math.floor(lab)));
    if (idx === 0) {
      out[off] = nanColor[0];
      out[off + 1] = nanColor[1];
      out[off + 2] = nanColor[2];
      out[off + 3] = nanColor[3];
      continue;
    }
    const c = lutColors[idx]!;
    out[off] = c[0];
    out[off + 1] = c[1];
    out[off + 2] = c[2];
    out[off + 3] = 1;
  }
  return out;
}
