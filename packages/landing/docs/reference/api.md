Complete export surface of `@brain.three.js/core`. Signatures are abbreviated — see each [plot page](/docs/plots/core/cortical/) for full option tables.

## Plot functions

```ts
plotCortical(container, options?: CorticalOptions): Promise<PlotHandle>
plotVertexwise(container, options: VertexwiseOptions): Promise<PlotHandle>
plotSubcortical(container, options?: SubcorticalOptions): Promise<PlotHandle>
plotConnectome(container, options: ConnectomeOptions): Promise<PlotHandle>
plotTracts(container, options?: TractOptions): Promise<PlotHandle>
plotVoxelwise(container, options: VoxelwiseOptions): Promise<PlotHandle>
```

All return `PlotHandle` (`element`, `update()`, `toPNG()`, `dispose()`) except `plotSubcortical` with `plotRegionsSeparately: true`, which resolves to `Promise<string[]>` of PNG data URLs.

## Data loaders

```ts
getAvailableResources(category?, source?): Promise<Record<string,string[]> | string[]>
// categories: 'cortical' | 'subcortical' | 'tracts' | 'bmesh' | 'label' | 'colormaps'

getAtlasRegions(atlas, category, source?): Promise<string[]>
// category: 'cortical' | 'subcortical' | 'tracts' | 'bmesh' | 'label'

loadSubcorticalAtlas(name, source?): Promise<SubcorticalData>
// → { regions: string[], meshes: Record<string, SurfaceData> }

loadTractAtlas(name, source?): Promise<TractAtlasData>
// → { regions: string[], tracts: Record<string, TractData> }
// TractData: { points, offsets, tangents, nStreamlines, nPoints }

loadBmeshSurfaces(name?, source?): Promise<BmeshSurfaces>
// → { L, R } of { positions, faces, nVertices }

fetchLut(name, source?): Promise<LutTable>   // colormap/label LUT
```

## Volume pipeline

```ts
parseNifti(input: ArrayBuffer | Uint8Array): Promise<NiftiVolume>
// → { data, shape, affine, datatypeCode, sclSlope, sclInter }

projectVol2Surf(nii, options?: ProjectVol2SurfOptions): Promise<ProjectedSurface>
// → { lh, rh, affine } — per-vertex values on a bmesh

sampleVolumeAtPoints(nii, points, interpolation?, assets?): Promise<{ data, affine }>

projectVol2Tract(nii, tract, options?): Promise<Float32Array>
projectVol2TractAtlas(nii, atlas?, options?): Promise<Record<string, Float32Array>>

extractVoxelwise(nii, opts?, assets?): Promise<VoxelExtractionResult>
// low-level voxel extraction without rendering
```

## Assets

```ts
fetchManifest(source?): Promise<Manifest>
fetchAsset(base, path): Promise<ArrayBuffer>
fetchJson<T>(base, path): Promise<T>
assetBase(source?): string
defaultAssetBase(): string
defaultWorkerBase(): string
resolveAssetUrl(base, path): string
resolveWorkerUrl(emittedUrl, source?): string
type AssetSource = { baseUrl?: string; manifest?: Manifest }
```

## Types

```ts
(PlotHandle,
  Size,
  StyleName,
  ViewName,
  ViewConfig,
  ViewsOption,
  CorticalOptions,
  ProcVertices,
  VertexwiseOptions,
  VertexMesh,
  LutSpec,
  SubcorticalOptions,
  ConnectomeOptions,
  TractOptions,
  VoxelwiseOptions,
  NiftiSource,
  ProjectVol2SurfOptions,
  ProjectedSurface,
  BmeshSurfaces,
  ProjectVol2TractOptions,
  ProjectVol2TractAtlasOptions,
  VoxelExtractionResult,
  VoxelShell,
  SurfaceData,
  SubcorticalData,
  TractData,
  TractAtlasData,
  Manifest,
  RegionData,
  AssetSource);
```
