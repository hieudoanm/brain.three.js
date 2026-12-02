/**
 * Port of utils.generate_distinct_colors (yabplot/utils.py): golden-ratio
 * hue walk, coloured through matplotlib's `hsv` colormap, seeded with
 * np.random.seed(42).
 *
 * np.random.seed(seed) only affects the FIRST hue (each later hue is a
 * golden-ratio step); hue0 = RandomState(seed).rand() — see pyrandom.ts
 * for the MT19937 port (verified bit-exact against numpy/Python).
 *
 * matplotlib's `hsv` is a LinearSegmentedColormap built from the
 * quantized segmentdata below (matplotlib/_cm.py `datad['hsv']`), NOT
 * colorsys.hsv_to_rgb — the two differ.
 */

type Knots = ReadonlyArray<readonly [number, number, number]>;

// (x, y_left, y_right) control points per channel
const HSV_RED: Knots = [
  [0.0, 1.0, 1.0],
  [0.15873, 1.0, 1.0],
  [0.174603, 0.96875, 0.96875],
  [0.333333, 0.03125, 0.03125],
  [0.349206, 0.0, 0.0],
  [0.666667, 0.0, 0.0],
  [0.68254, 0.03125, 0.03125],
  [0.84127, 0.96875, 0.96875],
  [0.857143, 1.0, 1.0],
  [1.0, 1.0, 1.0],
];
const HSV_GREEN: Knots = [
  [0.0, 0.0, 0.0],
  [0.15873, 0.9375, 0.9375],
  [0.174603, 1.0, 1.0],
  [0.507937, 1.0, 1.0],
  [0.666667, 0.0625, 0.0625],
  [0.68254, 0.0, 0.0],
  [1.0, 0.0, 0.0],
];
const HSV_BLUE: Knots = [
  [0.0, 0.0, 0.0],
  [0.333333, 0.0, 0.0],
  [0.349206, 0.0625, 0.0625],
  [0.507937, 1.0, 1.0],
  [0.84127, 1.0, 1.0],
  [0.857143, 0.9375, 0.9375],
  [1.0, 0.09375, 0.09375],
];

/** LinearSegmentedColormap evaluation for one channel. */
function channelAt(knots: Knots, x: number): number {
  if (x <= knots[0]![0]) return knots[0]![2];
  const last = knots[knots.length - 1]!;
  if (x >= last[0]) return last[2];
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i]!;
    const b = knots[i + 1]!;
    if (x >= a[0] && x <= b[0]) {
      // interpolate from a's right value to b's left value
      const t = (x - a[0]) / (b[0] - a[0]);
      return a[2] + t * (b[1] - a[2]);
    }
  }
  return last[2];
}

// matplotlib Colormap.__call__ maps scalar x -> floor(x*N) into a
// 256-entry LUT built by sampling the segmentdata at i/(N-1).
const CMAP_N = 256;
function lutIndex(x: number): number {
  const h = ((x % 1) + 1) % 1;
  return Math.min(Math.floor(h * CMAP_N), CMAP_N - 1);
}

/** matplotlib.pyplot.cm.hsv(x)[:3] for scalar x in [0,1]. */
export function mplHsv(x: number): [number, number, number] {
  const u = lutIndex(x) / (CMAP_N - 1);
  return [
    channelAt(HSV_RED, u),
    channelAt(HSV_GREEN, u),
    channelAt(HSV_BLUE, u),
  ];
}

import { npRandomStateRand } from './pyrandom';

const GOLDEN = 0.618033988749895;

/** n visually distinct RGB colours (each channel in [0,1]). */
export function generateDistinctColors(
  n: number,
  seed = 42
): [number, number, number][] {
  const out: [number, number, number][] = [];
  let hue = npRandomStateRand(seed);
  for (let i = 0; i < n; i++) {
    hue = (hue + GOLDEN) % 1.0;
    out.push(mplHsv(hue));
  }
  return out;
}
