# 06 — API Specification

The public surface is `@brain.three.js/core` (`packages/libs/core/src/index.ts`). Framework consumers use the matching binding — `@brain.three.js/react` (`useBrainPlot`, `BrainPlot`), `@brain.three.js/solid` (`createBrainPlot`, `BrainPlot`), `@brain.three.js/vue` (`useBrainPlot`, `BrainPlot`) or `@brain.three.js/svelte` (`createBrainPlot`, `BrainPlot`).

## Plot functions

All take `(container: HTMLElement, options)` and return `Promise<PlotHandle>`.

| Function          | Purpose                                            |
| ----------------- | -------------------------------------------------- |
| `plotCortical`    | Cortical parcellation / continuous surface figures |
| `plotVertexwise`  | Vertex-wise surface maps                           |
| `plotSubcortical` | Subcortical structure figures                      |
| `plotConnectome`  | Node-link connectome diagrams                      |
| `plotTracts`      | Tractogram bundle figures                          |
| `plotVoxelwise`   | NIfTI volume → nested isosurface shells            |

Option types: `CorticalOptions`, `VertexwiseOptions`, `SubcorticalOptions`, `ConnectomeOptions`, `TractOptions`, `VoxelwiseOptions` — see the module `README.md` and `packages/landing/docs/` for the full reference.

## Projection helpers

`projectVol2Surf`, `projectVol2Tract`, `projectVol2TractAtlas`, `sampleVolumeAtPoints` (worker-backed); `parseNifti`, `extractVoxelwise`, `extractVoxelShells`, `loadBmeshSurfaces`.

## Data helpers

`getAvailableResources`, `getAtlasRegions`, `fetchLut`, `loadSubcorticalAtlas`, `loadTractAtlas`, `fetchManifest`, `fetchAsset`, `resolveAssetUrl`, `assetBase`, `defaultAssetBase`, `resolveWorkerUrl`, typed-array views (`f32View`/`u32View`/`i32View`).

## Shared types

`PlotHandle` (`update`, `toPNG`, `dispose`), `Size`, `StyleName`, `ViewConfig`, `ViewName`, `ViewsOption`, `AssetSource`, `Manifest`, `NiftiVolume`, `ProjectedSurface`, `TractData`, `SubcorticalData`, …

## Assets contract

Consumers must serve `assets/` (manifest + bins + `dist/assets/*.worker-*` chunks) under one base URL and pass `{ assets: { baseUrl } }`. The landing uses `<basePath>/assets/`; `defaultAssetBase()` derives it from `import.meta.url` for bundler-friendly setups.
