/**
 * brain.three.js — independent browser visualizations for Blender-generated
 * brain atlases.
 */

export {
  plotCortical,
  type CorticalOptions,
  type ProcVertices,
} from './plots/cortical';

export {
  getAvailableResources,
  getAtlasRegions,
  fetchLut,
  type ResourceCategory,
} from './data/resources';

export {
  GLB_CORTICAL_ATLASES,
  GLB_CORTICAL_ATLAS_NAMES,
  isGlbCorticalAtlas,
  loadGlbCorticalAtlas,
  parseGlb,
  parseGlbCorticalAtlas,
  type GlbAtlasMetadata,
  type GlbCorticalAtlas,
  type GlbDocument,
  type LutTable,
} from './data/glb';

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
  ViewsOption,
} from './render/types';
