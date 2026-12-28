import type { BrainPlotKind } from '@brain.three.js/react';
export type PlotKind = BrainPlotKind;

/** Gallery entries for the consolidated multimodal brain.glb atlas. */
export interface GalleryEntry {
  id: string;
  kind: PlotKind;
  title: string;
  blurb: string;
  call: string;
  options?: Record<string, unknown>;
  prepare?: () => Promise<Record<string, unknown>>;
  tags: string[];
}

type V3 = [number, number, number];

const ZOOM = 0.9;
const LATS = ['left_lateral', 'right_lateral'];
const LATS_MED = [
  'left_lateral',
  'left_medial',
  'right_medial',
  'right_lateral',
];
const ALL_FOUR = ['left_lateral', 'superior', 'right_lateral', 'posterior'];

const SCALP_CENTER: V3 = [0, -10, 5];
const SCALP_RADII: V3 = [88, 108, 100];

function scalpPoint(thetaDeg: number, phiDeg: number): V3 {
  const theta = (thetaDeg * Math.PI) / 180;
  const phi = (phiDeg * Math.PI) / 180;
  return [
    SCALP_RADII[0] * Math.sin(theta) * Math.cos(phi),
    SCALP_CENTER[1] + SCALP_RADII[1] * Math.sin(theta) * Math.sin(phi),
    SCALP_CENTER[2] + SCALP_RADII[2] * Math.cos(theta),
  ];
}

function scalpNormal(position: V3): V3 {
  const raw: V3 = [
    position[0] / (SCALP_RADII[0] * SCALP_RADII[0]),
    (position[1] - SCALP_CENTER[1]) / (SCALP_RADII[1] * SCALP_RADII[1]),
    (position[2] - SCALP_CENTER[2]) / (SCALP_RADII[2] * SCALP_RADII[2]),
  ];
  const length = Math.hypot(raw[0], raw[1], raw[2]) || 1;
  return [raw[0] / length, raw[1] / length, raw[2] / length];
}

const EEG_SPECS: Array<[string, number, number]> = [
  ['Cz', 0, 0],
  ['Fz', 32, 90],
  ['Pz', 32, -90],
  ['F3', 42, 125],
  ['F4', 42, 55],
  ['FC3', 54, 145],
  ['FC4', 54, 35],
  ['C3', 54, 180],
  ['C4', 54, 0],
  ['CP3', 58, -145],
  ['CP4', 58, -35],
  ['P3', 46, -125],
  ['P4', 46, -55],
  ['T7', 74, 180],
  ['T8', 74, 0],
  ['F7', 64, 145],
  ['F8', 64, 35],
  ['O1', 66, -135],
  ['O2', 66, -45],
];

const EEG_ELECTRODES = EEG_SPECS.map(([name, theta, phi], index) => ({
  name,
  position: scalpPoint(theta, phi),
  value: Math.sin(index * 0.73) * 2.4 + Math.cos(index * 0.31),
}));

const MEG_SENSORS = Array.from({ length: 48 }, (_, index) => {
  const band = Math.floor(index / 12);
  const slot = index % 12;
  const theta = 22 + band * 17;
  const phi = slot * 30 + (band % 2) * 15;
  const position = scalpPoint(theta, phi);
  return {
    name: `M${index + 1}`,
    position,
    orientation: scalpNormal(position),
    value: Math.sin(index * 0.41) * 1.8,
  };
});

const FMRI_POINTS = Array.from({ length: 90 }, (_, index) => {
  const angle = index * 2.399963229728653;
  const radius = 2 + 14 * Math.sqrt((index % 30) / 30);
  const center: V3 = [-36, -3, 43];
  const position: V3 = [
    center[0] + Math.cos(angle) * radius * 0.9,
    center[1] + Math.sin(angle) * radius * 0.55,
    center[2] + Math.sin(index * 0.67) * 7,
  ];
  return {
    position,
    value: 4.8 * Math.exp(-(radius * radius) / 180) + Math.sin(index) * 0.25,
  };
});

const FNIRS_SOURCE_SPECS: Array<[string, number, number]> = [
  ['S1', 40, 125],
  ['S2', 48, 145],
  ['S3', 55, 115],
  ['S4', 63, 140],
];
const FNIRS_DETECTOR_SPECS: Array<[string, number, number]> = [
  ['D1', 45, 105],
  ['D2', 52, 130],
  ['D3', 59, 155],
  ['D4', 68, 120],
];
const FNIRS_SOURCES = FNIRS_SOURCE_SPECS.map(([name, theta, phi]) => ({
  name,
  position: scalpPoint(theta, phi),
}));
const FNIRS_DETECTORS = FNIRS_DETECTOR_SPECS.map(([name, theta, phi]) => ({
  name,
  position: scalpPoint(theta, phi),
}));
const FNIRS_CHANNELS = [
  ['S1', 'D1', 1.8],
  ['S1', 'D2', 1.1],
  ['S2', 'D2', 2.6],
  ['S2', 'D3', 0.8],
  ['S3', 'D1', -0.6],
  ['S3', 'D4', 1.5],
  ['S4', 'D3', 2.1],
  ['S4', 'D4', 0.4],
].map(([source, detector, value]) => ({ source, detector, value }));

const CONNECTOME_NODE_SPECS: Array<[string, string, number]> = [
  ['L motor', 'L_precentral_gyrus', 1.5],
  ['R motor', 'R_precentral_gyrus', 1.1],
  ['L sensory', 'L_postcentral_gyrus', 0.8],
  ['R sensory', 'R_postcentral_gyrus', 0.6],
  ['L temporal', 'L_superior_temporal_gyrus', -0.5],
  ['R temporal', 'R_superior_temporal_gyrus', -0.2],
];
const CONNECTOME_NODES = CONNECTOME_NODE_SPECS.map(([name, region, value]) => ({
  name,
  region,
  value,
}));
const CONNECTOME_MATRIX = Array.from({ length: CONNECTOME_NODES.length }, () =>
  Array.from({ length: CONNECTOME_NODES.length }, () => 0)
);
for (const [source, target, value] of [
  [0, 1, 0.55],
  [0, 2, 0.9],
  [1, 3, 0.75],
  [2, 3, 0.35],
  [2, 4, 0.65],
  [3, 5, 0.5],
  [4, 5, 0.4],
  [0, 4, 0.25],
] as Array<[number, number, number]>) {
  CONNECTOME_MATRIX[source]![target] = value;
  CONNECTOME_MATRIX[target]![source] = value;
}

const CORTICAL_DATA = {
  L_precentral_gyrus: 1.8,
  R_precentral_gyrus: 1.2,
  L_postcentral_gyrus: 1.1,
  L_superior_frontal_gyrus: -0.8,
  R_superior_temporal_gyrus: 0.9,
};

const SUBCORTICAL_DATA = {
  L_thalamus: 1.7,
  R_thalamus: 1.4,
  L_body_of_caudate: 1.1,
  R_body_of_caudate: 0.7,
  L_putamen: -0.9,
  R_putamen: -0.7,
  L_basilar_part_of_pons: 0.8,
  R_basilar_part_of_pons: 0.8,
};

export const GALLERY_PLOTS: GalleryEntry[] = [
  {
    id: 'whole-brain-atlas',
    kind: 'brain',
    title: 'Whole brain — 283 anatomical structures',
    blurb:
      'Reference-derived cortical, subcortical, white-matter, ventricular, cerebellar, and brainstem meshes from one brain.glb.',
    call: 'plotBrain({ atlas: "brain", views: ["left_lateral", "superior", "right_lateral", "posterior"] })',
    options: { atlas: 'brain', zoom: ZOOM, views: ALL_FOUR },
    tags: ['brain.glb', '283 structures', '4 views'],
  },
  {
    id: 'cortical-region-data',
    kind: 'brain',
    title: 'Cortical regions — continuous data',
    blurb:
      'Region→value mapping on detailed reference-derived cortical gyri; unmapped structures stay neutral.',
    call: 'plotBrain({ data: values, systems: ["cortical"], cmap: "coolwarm", style: "sculpted" })',
    options: {
      data: CORTICAL_DATA,
      atlas: 'brain',
      systems: ['cortical'],
      style: 'sculpted',
      cmap: 'coolwarm',
      zoom: ZOOM,
      views: LATS_MED,
    },
    tags: ['cortical', 'region data', 'sculpted'],
  },
  {
    id: 'subcortical-structures',
    kind: 'brain',
    title: 'Subcortical structures and brainstem',
    blurb:
      'Deep grey-matter nuclei, thalamus, and brainstem rendered without the occluding cortical mantle.',
    call: 'plotBrain({ data: values, systems: ["subcortical", "thalamic", "brainstem"], cmap: "plasma" })',
    options: {
      data: SUBCORTICAL_DATA,
      atlas: 'brain',
      systems: ['subcortical', 'thalamic', 'brainstem'],
      style: 'glossy',
      cmap: 'plasma',
      zoom: ZOOM,
      views: ['left_lateral', 'anterior', 'superior'],
    },
    tags: ['subcortical', 'thalamus', 'brainstem'],
  },
  {
    id: 'connectome-network',
    kind: 'brain',
    title: 'Connectome — weighted anatomical network',
    blurb:
      'Weighted edges between anatomical region centroids rendered as curved coloured tubes over detailed cortical anatomy.',
    call: 'plotBrain({ systems: ["cortical"], connectome: { nodes, matrix, threshold: 0.2 } })',
    options: {
      atlas: 'brain',
      systems: ['cortical'],
      connectome: {
        nodes: CONNECTOME_NODES,
        matrix: CONNECTOME_MATRIX,
        threshold: 0.2,
        curvature: 0.28,
        curveSegments: 18,
        edgeRadius: 1.1,
        nodeRadius: 2.7,
      },
      cmap: 'viridis',
      zoom: ZOOM,
      views: ['left_lateral', 'superior', 'right_lateral'],
    },
    tags: ['connectome', 'matrix', 'network'],
  },
  {
    id: 'eeg-scalp-electrodes',
    kind: 'brain',
    title: 'EEG — scalp electrode values',
    blurb:
      'Electrode spheres in anatomical RAS millimetres over a translucent scalp scaffold and detailed cortical anatomy.',
    call: 'plotBrain({ systems: ["cortical"], showScaffold: true, eeg: { electrodes, values } })',
    options: {
      atlas: 'brain',
      systems: ['cortical'],
      showScaffold: true,
      scaffoldOpacity: 0.12,
      eeg: { electrodes: EEG_ELECTRODES, radius: 2.6 },
      cmap: 'coolwarm',
      zoom: ZOOM,
      views: ['left_lateral', 'superior', 'right_lateral'],
    },
    tags: ['EEG', 'electrodes', 'scalp'],
  },
  {
    id: 'meg-sensor-orientations',
    kind: 'brain',
    title: 'MEG — sensor field and orientations',
    blurb:
      'Sensor positions with radial orientation lines, using the same anatomical coordinate frame as the brain atlas.',
    call: 'plotBrain({ systems: ["cortical"], showScaffold: true, meg: { sensors, showOrientations: true } })',
    options: {
      atlas: 'brain',
      systems: ['cortical'],
      showScaffold: true,
      scaffoldOpacity: 0.1,
      meg: {
        sensors: MEG_SENSORS,
        radius: 1.8,
        showOrientations: true,
        orientationLength: 10,
      },
      cmap: 'viridis',
      zoom: ZOOM,
      views: ['left_lateral', 'superior', 'posterior'],
    },
    tags: ['MEG', 'sensors', 'orientations'],
  },
  {
    id: 'fmri-activation-points',
    kind: 'brain',
    title: 'fMRI — activation samples',
    blurb:
      'A statistical activation cloud in anatomical RAS millimetres projected over the precentral cortical surface.',
    call: 'plotBrain({ systems: ["cortical"], fmri: { points, values, pointSize: 5 } })',
    options: {
      atlas: 'brain',
      systems: ['cortical'],
      fmri: {
        points: FMRI_POINTS.map((point) => point.position),
        values: FMRI_POINTS.map((point) => point.value),
        pointSize: 5,
        opacity: 0.9,
      },
      cmap: 'plasma',
      zoom: ZOOM,
      views: ['left_lateral', 'superior'],
    },
    tags: ['fMRI', 'activation', 'RAS mm'],
  },
  {
    id: 'fnirs-channels',
    kind: 'brain',
    title: 'fNIRS — optodes and channels',
    blurb:
      'Source/detector optodes and channel tubes on the scalp scaffold, coloured by haemodynamic or statistical values.',
    call: 'plotBrain({ systems: ["cortical"], showScaffold: true, fnirs: { sources, detectors, channels } })',
    options: {
      atlas: 'brain',
      systems: ['cortical'],
      showScaffold: true,
      scaffoldOpacity: 0.14,
      fnirs: {
        sources: FNIRS_SOURCES,
        detectors: FNIRS_DETECTORS,
        channels: FNIRS_CHANNELS,
        optodeRadius: 2.4,
        channelRadius: 1.4,
      },
      cmap: 'coolwarm',
      zoom: ZOOM,
      views: LATS,
    },
    tags: ['fNIRS', 'optodes', 'channels'],
  },
];

export function findGalleryEntry(
  id: string | null | undefined
): GalleryEntry | undefined {
  return GALLERY_PLOTS.find((p) => p.id === id);
}
