/**
 * brain.three.js — publication-quality 3D brain visualizations for the web.
 * TypeScript port of https://github.com/teanijarv/yabplot (MIT).
 */

export {
  getAvailableResources,
  getAtlasRegions,
  fetchLut,
  type ResourceCategory,
} from './data/resources';

export {
  plotCortical,
  type CorticalOptions,
  type ProcVertices,
} from './plots/cortical';

export { plotSubcortical, type SubcorticalOptions } from './plots/subcortical';

export {
  loadSubcorticalAtlas,
  type SubcorticalData,
  type SurfaceData,
} from './data/meshes';

export { plotConnectome, type ConnectomeOptions } from './plots/connectome';

export { plotTracts, type TractOptions } from './plots/tracts';

export {
  loadTractAtlas,
  type TractAtlasData,
  type TractData,
} from './data/meshes';

export {
  plotVertexwise,
  type VertexwiseOptions,
  type VertexMesh,
  type LutSpec,
} from './plots/vertexwise';

export {
  projectVol2Surf,
  sampleVolumeAtPoints,
  loadBmeshSurfaces,
  type NiftiSource,
  type ProjectVol2SurfOptions,
  type ProjectedSurface,
  type BmeshSurfaces,
} from './vol/project';

export { plotVoxelwise, type VoxelwiseOptions } from './plots/voxelwise';

export { extractVoxelwise, type VoxelExtractionResult } from './vol/voxel';
export { extractVoxelShells, type VoxelShell } from './vol/marching';

export {
  projectVol2Tract,
  projectVol2TractAtlas,
  type ProjectVol2TractOptions,
  type ProjectVol2TractAtlasOptions,
} from './vol/projectTract';

export { parseNifti, type NiftiVolume } from './vol/nifti';

export type {
  PlotHandle,
  Size,
  StyleName,
  ViewConfig,
  ViewName,
  ViewsOption,
} from './render/types';

export {
  fetchManifest,
  fetchAsset,
  resolveAssetUrl,
  assetBase,
  defaultAssetBase,
  defaultWorkerBase,
  resolveWorkerUrl,
  f32View,
  u32View,
  i32View,
  type AssetSource,
  type Manifest,
  type CorticalAtlas,
  type BinarySurface,
  type HemisphereEntry,
  type LutTable,
  type ColormapEntry,
} from './data/manifest';
