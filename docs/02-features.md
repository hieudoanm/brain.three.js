# 02 — Features

## Library (`packages/libs/core` + framework bindings)

- **Six plot functions** — `plotCortical`, `plotVertexwise`,
  `plotSubcortical`, `plotConnectome`, `plotTracts`, `plotVoxelwise`;
  every one returns a `PlotHandle` (`update` / `toPNG` / `dispose`).
- **Cortical plots** — aparc/AAL3/Brainnetome/Schaefer surfaces with
  region fills, boundaries, contours, and nine render styles
  (sculpted → sketch).
- **Subcortical & tract plots** — aseg/AAL3/MuSus-100/Tian structures and
  XTRACT/HCP-1065 streamline bundles with a context brain.
- **Connectome** — node-link diagrams from connectivity matrices.
- **Volume pipeline** — NIfTI-1 parsing, surface/tract projection, and
  voxelwise isosurface shells, all off the main thread in workers
  (`vol.worker`, `voxel.worker`).
- **Assets** — 30 atlases + meshes + colormaps bundled (~56 MB); manifest-
  driven fetch with typed-array decoding (`f32`/`u32`/`i32` views).
- **Export** — `toPNG()` rasterizes canvas + colorbar strip at device
  pixel ratio.

## Landing (`packages/landing`)

- **`/`** — hero with a live xtract tractogram (top view), feature grid,
  yabplot attribution card, CTA.
- **`/gallery`** — 11 live examples across all six plot functions in a
  dropdown selector; per-panel PNG download (960×540); skeleton loading;
  loaded plots stay cached across tab switches.
- **`/docs`** — 14-page documentation site (quickstart, installation,
  assets/atlases, volumes/workers, per-plot guides, shared options, API
  reference, atlas catalog) rendered from markdown.
- **Theming** — `brainthree-light`/`brainthree-dark` DaisyUI themes,
  persisted in `localStorage`, shared navbar/footer molecules.
