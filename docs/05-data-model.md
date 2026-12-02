# 05 — Data Model

## Asset manifest

`assets/manifest.json` is the single source of truth: every atlas/mesh/
colormap entry records its binary path(s), format (`f32`/`u32`/`i32`
typed arrays), shapes, and `bundled` flag. `fetchManifest` +
`fetchAsset`/`resolveAssetUrl` resolve paths against `assets.baseUrl`;
heavy entries flagged `bundled: false` resolve to the sibling
`assets-extra/` directory.

## Binary formats

- Surfaces/labels: geometry buffers + per-vertex/face scalar arrays.
- Tract atlases: streamline vertex buffers grouped by bundle.
- Volumes: raw NIfTI-1 (`.nii`/`.nii.gz`) parsed in `src/vol/nifti.ts`.

## Plot state

`BrainScene` owns renderer/camera/meshes; plot functions own option
resolution (`resolveViews`, `resolveLayout`, `defaultSize`). `PlotHandle`
is the only public state object — it wraps the scene and exposes
`update(partialOptions)`, `toPNG()`, `dispose()`.

## Workers

`projectVol2Surf`, `projectVol2Tract(Atlas)`, `extractVoxelwise`,
`sampleVolumeAtPoints` ship data to workers via transferable buffers;
worker URLs resolve per-`assets.baseUrl` (hashed filenames, cached per
base).
