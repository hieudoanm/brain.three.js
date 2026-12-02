import { moduleAssetBase } from './site';
import { syntheticNifti } from './synthetic-nifti';

/**
 * Single source of truth for the gallery — one entry per library feature.
 * `id` is the anchor (`/gallery/#<id>`) — keep it stable.
 *
 * Entries with `prepare` assemble their data asynchronously (synthetic
 * volumes, atlas region lists, connectivity matrices) and return the full
 * options object; `options` is merged underneath for static entries.
 */
import type { BrainPlotKind } from '@brain.three.js/react';
export type PlotKind = BrainPlotKind;

export interface GalleryEntry {
  id: string;
  kind: PlotKind;
  title: string;
  /** one-line description shown under the title */
  blurb: string;
  /** python-style API call shown as a code chip */
  call: string;
  options?: Record<string, unknown>;
  prepare?: () => Promise<Record<string, unknown>>;
  tags: string[];
}

const ZOOM = 0.9;
const assets = () => ({ baseUrl: moduleAssetBase() });

/** deterministic stand-in for a full per-region array (70 aparc regions) */
const FULL_ARRAY: number[] = Array.from(
  { length: 70 },
  (_, i) => Math.sin(i * 1.7) * 1.5 + ((i * 37) % 11) / 10 - 0.5
);

// mirror-symmetric orders: 'both'-side views (superior/inferior/posterior)
// sit between the lateral pair; medial views flank their own lateral view
const LATS = ['left_lateral', 'right_lateral'];
const LATS_MED = [
  'left_lateral',
  'left_medial',
  'right_medial',
  'right_lateral',
];
const TOP_CENTERED_3 = ['left_lateral', 'superior', 'right_lateral'];
const ALL_FOUR = ['left_lateral', 'superior', 'right_lateral', 'posterior'];

// ---------------------------------------------------------------------------
// async data builders — dynamic import keeps three.js out of the server bundle
// ---------------------------------------------------------------------------

async function vertexwiseOptions() {
  const mod = await import('@brain.three.js/core');
  const a = assets();
  const [nii, surf] = await Promise.all([
    syntheticNifti(),
    mod.loadBmeshSurfaces('midthickness', a),
  ]);
  const proj = await mod.projectVol2Surf(nii, {
    bmesh: 'midthickness',
    assets: a,
  });
  const toMesh = (
    s: { positions: Float32Array; faces: Uint32Array },
    vals: Float32Array
  ) => ({
    positions: s.positions,
    faces: s.faces,
    scalars: { Data: vals },
  });
  return {
    lh: toMesh(surf.L, proj.lh),
    rh: toMesh(surf.R, proj.rh),
    scalars: 'Data',
    cmap: 'coolwarm',
    vminmax: [-2, 2],
    style: 'matte',
    zoom: ZOOM,
    views: LATS_MED,
  };
}

async function subcorticalOptions() {
  const mod = await import('@brain.three.js/core');
  const regions = await mod.getAtlasRegions('aseg', 'subcortical', assets());
  const data: Record<string, number> = {};
  regions.forEach((name, i) => {
    // every 4th region left unmapped -> shows nanAlpha
    data[name] =
      i % 4 === 3 ? NaN : Math.sin(i * 1.7) * 1.5 + ((i * 37) % 11) / 10 - 0.5;
  });
  return {
    atlas: 'aseg',
    data,
    cmap: 'coolwarm',
    nanAlpha: 0.2,
    style: 'matte',
    zoom: ZOOM,
    views: LATS_MED,
  };
}

async function connectomeOptions() {
  const mod = await import('@brain.three.js/core');
  const regions = await mod.getAtlasRegions('aparc', 'cortical', assets());
  const n = regions.length;
  let seed = 42;
  const rnd = () =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const matrix: number[][] = [];
  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    for (let j = 0; j < n; j++) {
      row.push(i === j ? 0 : rnd() < 0.12 ? rnd() * 2 - 0.5 : 0);
    }
    matrix.push(row);
  }
  // symmetrise
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const v = (matrix[i]![j]! + matrix[j]![i]!) / 2;
      matrix[i]![j] = v;
      matrix[j]![i] = v;
    }
  return {
    matrix,
    atlas: 'aparc',
    nodeColor: 'strength',
    edgeThreshold: '90%',
    edgeCmap: 'viridis',
    style: 'default',
    zoom: ZOOM,
    views: TOP_CENTERED_3,
  };
}

async function tractsOptions() {
  const mod = await import('@brain.three.js/core');
  const names = await mod.getAtlasRegions('xtract_tiny', 'tracts', assets());
  const data: Record<string, number> = {};
  names.forEach((name, i) => {
    data[name] = Math.sin(i * 1.7);
  });
  return {
    atlas: 'xtract_tiny',
    data,
    cmap: 'coolwarm',
    alpha: 0.9,
    style: 'default',
    zoom: ZOOM,
    views: TOP_CENTERED_3,
  };
}

async function voxelwiseOptions() {
  return {
    nii: await syntheticNifti(),
    threshold: '85%',
    nLevels: 12,
    blurSigma: 1,
    cmap: 'coolwarm',
    style: 'default',
    zoom: ZOOM,
    views: TOP_CENTERED_3,
  };
}

// ---------------------------------------------------------------------------

export const GALLERY_PLOTS: GalleryEntry[] = [
  {
    id: 'cortical-atlas',
    kind: 'cortical',
    title: 'Cortical atlas — categorical',
    blurb:
      'One colour per region, no data — the parcellation itself on four views.',
    call: 'plotCortical({ atlas: "aparc", views: ["left_lateral", "superior", "right_lateral", "posterior"] })',
    options: { atlas: 'aparc', zoom: ZOOM, views: ALL_FOUR },
    tags: ['aparc', '4 views'],
  },
  {
    id: 'cortical-sculpted',
    kind: 'cortical',
    title: 'Cortical — sculpted, partial dict',
    blurb: 'Sparse region→value dict; unmapped regions stay gray (nan_color).',
    call: 'plotCortical({ data: dmap, atlas: "aparc", cmap: "coolwarm", style: "sculpted" })',
    options: {
      data: { L_precentral: 1.2, L_postcentral: -0.8, R_precentral: 0.5 },
      atlas: 'aparc',
      style: 'sculpted',
      cmap: 'coolwarm',
      zoom: ZOOM,
      views: LATS_MED,
    },
    tags: ['aparc', 'sculpted', 'partial data'],
  },
  {
    id: 'cortical-matte-blur',
    kind: 'cortical',
    title: 'Cortical — matte + vertex blur',
    blurb:
      'Full per-region array on the pial surface with gaussian-blurred vertices.',
    call: 'plotCortical({ data: values, bmesh: "pial", cmap: "viridis", vminmax: [-2, 2], procVertices: "blur", style: "matte" })',
    options: {
      data: FULL_ARRAY,
      bmesh: 'pial',
      style: 'matte',
      cmap: 'viridis',
      vminmax: [-2, 2],
      procVertices: 'blur',
      zoom: ZOOM,
      views: ALL_FOUR,
    },
    tags: ['aparc', 'pial', 'blur', 'matte'],
  },
  {
    id: 'cortical-contours',
    kind: 'cortical',
    title: 'Cortical — region contours',
    blurb: 'Boundary tubes drawn along every region edge, flat style.',
    call: 'plotCortical({ data: dmap, cmap: "Greys", contours: { color: "black", line_width: 0.6 }, style: "flat" })',
    options: {
      data: { L_precentral: 1, R_precentral: 1 },
      style: 'flat',
      cmap: 'Greys',
      contours: { color: 'black', line_width: 0.6 },
      zoom: ZOOM,
      views: LATS,
    },
    tags: ['aparc', 'flat', 'contours'],
  },
  {
    id: 'cortical-contours-glossy',
    kind: 'cortical',
    title: 'Cortical — per-region contours',
    blurb:
      'Per-region border styling: red wide on precentral, white on the rest.',
    call: 'plotCortical({ data: subset, cmap: "plasma", contours: { L_precentral: { color: "red" } }, style: "glossy" })',
    options: {
      data: { L_precentral: 0.9, L_postcentral: -0.6, R_precentral: 0.7 },
      style: 'glossy',
      cmap: 'plasma',
      contours: {
        L_precentral: { color: 'red', line_width: 2 },
        R_precentral: { color: 'white', line_width: 1.5 },
      },
      zoom: ZOOM,
      views: ['left_lateral', 'superior'],
    },
    tags: ['aparc', 'glossy', 'contours'],
  },
  {
    id: 'cortical-sketch',
    kind: 'cortical',
    title: 'Cortical — sketch style',
    blurb: 'Stipple-dot rendering, view-dependent point placement.',
    call: 'plotCortical({ data: dmap, style: "sketch", views: ["left_lateral", "superior", "right_lateral", "inferior"] })',
    options: {
      data: { L_precentral: 1, L_postcentral: -1 },
      style: 'sketch',
      zoom: ZOOM,
      views: ['left_lateral', 'superior', 'right_lateral', 'inferior'],
    },
    tags: ['sketch', '4 views'],
  },
  {
    id: 'vertexwise',
    kind: 'vertexwise',
    title: 'Vertex-wise stat map',
    blurb:
      'A synthetic NIfTI volume projected onto the midthickness surface — the projectVol2Surf → plotVertexwise pipeline.',
    call: 'projectVol2Surf(nii) → plotVertexwise({ lh, rh, scalars: "Data", cmap: "coolwarm" })',
    prepare: vertexwiseOptions,
    tags: ['midthickness', 'projectVol2Surf', 'coolwarm'],
  },
  {
    id: 'subcortical',
    kind: 'subcortical',
    title: 'Subcortical — aseg',
    blurb:
      'Deep-gray structures with per-region values; unmapped regions dimmed by nanAlpha.',
    call: 'plotSubcortical({ atlas: "aseg", data: dmap, cmap: "coolwarm", nanAlpha: 0.2 })',
    prepare: subcorticalOptions,
    tags: ['aseg', '14 regions', 'nanAlpha'],
  },
  {
    id: 'connectome',
    kind: 'connectome',
    title: 'Connectome',
    blurb:
      'Region centroids on the cortical surface joined by weighted edges — node size by strength, edges by a colormap.',
    call: 'plotConnectome({ matrix, atlas: "aparc", nodeColor: "strength", edgeCmap: "viridis" })',
    prepare: connectomeOptions,
    tags: ['aparc', 'matrix', 'edges'],
  },
  {
    id: 'tracts',
    kind: 'tracts',
    title: 'Tractogram — xtract',
    blurb:
      ' streamline bundles as wide lines, coloured by a per-tract scalar — the heaviest atlas in the bundle.',
    call: 'plotTracts({ atlas: "xtract_tiny", data: perTract, cmap: "coolwarm", alpha: 0.9 })',
    prepare: tractsOptions,
    tags: ['xtract_tiny', '37 bundles', 'streamlines'],
  },
  {
    id: 'voxelwise',
    kind: 'voxelwise',
    title: 'Voxel-wise — nested shells',
    blurb:
      'Marching-tetrahedra isosurfaces extracted in a worker, drawn X-ray style inside the context brain.',
    call: 'plotVoxelwise({ nii, threshold: "85%", nLevels: 12, cmap: "coolwarm" })',
    prepare: voxelwiseOptions,
    tags: ['NIfTI', 'nested shells', 'worker'],
  },
];

export function findGalleryEntry(
  id: string | null | undefined
): GalleryEntry | undefined {
  return GALLERY_PLOTS.find((p) => p.id === id);
}
