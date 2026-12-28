import type { BrainPlotKind } from '@brain.three.js/react';
export type PlotKind = BrainPlotKind;

/**
 * Gallery entries for the independent brainthree20 GLB atlas. `id` is the
 * anchor (`/gallery/#<id>`) — keep it stable.
 */
export interface GalleryEntry {
  id: string;
  kind: PlotKind;
  title: string;
  /** one-line description shown under the title */
  blurb: string;
  /** API call shown as a code chip */
  call: string;
  options?: Record<string, unknown>;
  prepare?: () => Promise<Record<string, unknown>>;
  tags: string[];
}

const ZOOM = 0.9;

// mirror-symmetric orders: 'both'-side views (superior/inferior/posterior)
// sit between the lateral pair; medial views flank their own lateral view
const LATS = ['left_lateral', 'right_lateral'];
const LATS_MED = [
  'left_lateral',
  'left_medial',
  'right_medial',
  'right_lateral',
];
const ALL_FOUR = ['left_lateral', 'superior', 'right_lateral', 'posterior'];

/** deterministic stand-in for a full per-region array (20 brainthree20 regions) */
const FULL_ARRAY: number[] = Array.from(
  { length: 20 },
  (_, i) => Math.sin(i * 1.7) * 1.5 + ((i * 37) % 11) / 10 - 0.5
);

const SENSORIMOTOR_DATA = {
  L_sensorimotor: 1.2,
  R_sensorimotor: 0.8,
  L_frontal_pole: -0.5,
};

export const GALLERY_PLOTS: GalleryEntry[] = [
  {
    id: 'cortical-atlas',
    kind: 'cortical',
    title: 'Cortical atlas — categorical',
    blurb:
      'One colour per region, no data — the independent Blender-generated brainthree20 GLB atlas on four views.',
    call: 'plotCortical({ atlas: "brainthree20", views: ["left_lateral", "superior", "right_lateral", "posterior"] })',
    options: { atlas: 'brainthree20', zoom: ZOOM, views: ALL_FOUR },
    tags: ['brainthree20', 'GLB', '4 views'],
  },
  {
    id: 'cortical-sculpted',
    kind: 'cortical',
    title: 'Cortical — sculpted, partial dict',
    blurb: 'Sparse region→value dict; unmapped regions stay gray (nanColor).',
    call: 'plotCortical({ data: dmap, atlas: "brainthree20", cmap: "coolwarm", style: "sculpted" })',
    options: {
      data: SENSORIMOTOR_DATA,
      atlas: 'brainthree20',
      style: 'sculpted',
      cmap: 'coolwarm',
      zoom: ZOOM,
      views: LATS_MED,
    },
    tags: ['brainthree20', 'sculpted', 'partial data'],
  },
  {
    id: 'cortical-matte-blur',
    kind: 'cortical',
    title: 'Cortical — matte + vertex blur',
    blurb:
      'Full per-region array on the embedded cortical surfaces with gaussian-blurred vertices.',
    call: 'plotCortical({ data: values, atlas: "brainthree20", cmap: "viridis", vminmax: [-2, 2], procVertices: "blur", style: "matte" })',
    options: {
      data: FULL_ARRAY,
      atlas: 'brainthree20',
      style: 'matte',
      cmap: 'viridis',
      vminmax: [-2, 2],
      procVertices: 'blur',
      zoom: ZOOM,
      views: ALL_FOUR,
    },
    tags: ['brainthree20', 'blur', 'matte'],
  },
  {
    id: 'cortical-contours',
    kind: 'cortical',
    title: 'Cortical — region contours',
    blurb: 'Boundary tubes drawn along every region edge, flat style.',
    call: 'plotCortical({ data: dmap, atlas: "brainthree20", cmap: "greys", contours: { color: "black", line_width: 0.6 }, style: "flat" })',
    options: {
      data: SENSORIMOTOR_DATA,
      atlas: 'brainthree20',
      style: 'flat',
      cmap: 'greys',
      contours: { color: 'black', line_width: 0.6 },
      zoom: ZOOM,
      views: LATS,
    },
    tags: ['brainthree20', 'flat', 'contours'],
  },
  {
    id: 'cortical-contours-glossy',
    kind: 'cortical',
    title: 'Cortical — per-region contours',
    blurb:
      'Per-region border styling: red wide on sensorimotor cortex, white on the opposite hemisphere.',
    call: 'plotCortical({ data: subset, atlas: "brainthree20", cmap: "plasma", contours: { L_sensorimotor: { color: "red" } }, style: "glossy" })',
    options: {
      data: SENSORIMOTOR_DATA,
      atlas: 'brainthree20',
      style: 'glossy',
      cmap: 'plasma',
      contours: {
        L_sensorimotor: { color: 'red', line_width: 2 },
        R_sensorimotor: { color: 'white', line_width: 1.5 },
      },
      zoom: ZOOM,
      views: ['left_lateral', 'superior'],
    },
    tags: ['brainthree20', 'glossy', 'contours'],
  },
  {
    id: 'cortical-sketch',
    kind: 'cortical',
    title: 'Cortical — sketch style',
    blurb: 'Stipple-dot rendering, view-dependent point placement.',
    call: 'plotCortical({ data: dmap, atlas: "brainthree20", style: "sketch", views: ["left_lateral", "superior", "right_lateral", "inferior"] })',
    options: {
      data: SENSORIMOTOR_DATA,
      atlas: 'brainthree20',
      style: 'sketch',
      zoom: ZOOM,
      views: ['left_lateral', 'superior', 'right_lateral', 'inferior'],
    },
    tags: ['brainthree20', 'sketch', '4 views'],
  },
];

export function findGalleryEntry(
  id: string | null | undefined
): GalleryEntry | undefined {
  return GALLERY_PLOTS.find((p) => p.id === id);
}
