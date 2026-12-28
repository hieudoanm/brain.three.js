/**
 * brain.three.js — independent browser visualizations of the consolidated
 * reference-derived multimodal brain atlas.
 */

export {
  plotBrain,
  type BrainOptions,
  type EEGOverlay,
  type FMRIOverlay,
  type FNIRSChannel,
  type FNIRSNode,
  type FNIRSOverlay,
  type MEGOverlay,
  type MEGSensorInput,
  type SensorInput,
  type Vec3,
} from './plots/brain';

export {
  getAvailableResources,
  getAtlasRegions,
  fetchLut,
  type ResourceCategory,
} from './data/resources';

export {
  GLB_BRAIN_ATLASES,
  GLB_BRAIN_ATLAS_NAMES,
  isGlbBrainAtlas,
  loadGlbBrainAtlas,
  parseGlb,
  parseGlbBrainAtlas,
  type GlbAtlasMetadata,
  type GlbBrainAtlas,
  type GlbBrainMesh,
  type GlbBrainRegion,
  type GlbDocument,
  type LutTable,
} from './data/glb';

export type {
  ConnectomeColor,
  ConnectomeEdge,
  ConnectomeNode,
  ConnectomeOverlay,
} from './geometry/connectome';

export {
  assetBase,
  defaultAssetBase,
  resolveAssetUrl,
  type AssetSource,
} from './data/assets';

export {
  availableColormaps,
  loadColormap,
  sampleColormap,
  type ColormapTable,
} from './color/colormaps';

export type {
  PlotHandle,
  Size,
  StyleName,
  ViewConfig,
  ViewName,
  ViewRotation,
  ViewsOption,
} from './render/types';
