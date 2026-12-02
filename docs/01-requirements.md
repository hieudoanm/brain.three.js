# 01 — Requirements

## Functional requirements

- **FR-1** Feature parity with yabplot's Python API: six plot functions
  (`plotCortical`, `plotVertexwise`, `plotSubcortical`, `plotConnectome`,
  `plotTracts`, `plotVoxelwise`) with the same option names and semantics.
- **FR-2** Ship the same bundled atlases as the Python package — cortical
  parcellations (aparc, AAL3, Brainnetome, Schaefer 100–1000, …),
  subcortical segmentations (aseg, AAL3, MuSus-100, Tian), tract atlases
  (XTRACT, HCP-1065), meshes, colormaps — as committed binary assets with
  a manifest.
- **FR-3** Accept the same data shapes: full arrays (strict ordering) and
  partial dicts keyed by region/vertex name.
- **FR-4** Render multi-view figures (lateral/medial/inferior/superior/
  posterior) in one canvas via scissor viewports — one WebGL context per
  plot.
- **FR-5** Support the Python styling model: sculpted/matte/glossy/flat/
  toon/soft/glass/sketch styles, continuous + categorical colormaps,
  region contours, X-ray tracts, SVG colorbar strips.
- **FR-6** Volume pipeline parity: NIfTI parsing, `projectVol2Surf`,
  `projectVol2Tract(Atlas)`, `sampleVolumeAtPoints`, voxelwise marching-
  tetrahedra shells — executed in Web Workers.
- **FR-7** `PlotHandle` contract: `update()`, `toPNG()`, `dispose()`.
- **FR-8** Graceful failure: asset fetch errors and missing WebGL surface
  as rejections/overlay states, never white-screen crashes.

## Non-functional requirements

- **NFR-1** `three.js` is the only runtime 3D dependency; no UI framework,
  no scene-graph helper libs inside the library.
- **NFR-2** Deterministic asset pipeline — binaries regenerated from the
  Python converter, never hand-edited.
- **NFR-3** Heavy assets stay out of the npm payload (`assets-extra/`,
  gitignored, ~1.3 GB).
- **NFR-4** Numeric parity — Python-generated fixtures gate the port
  (vitest, 35 tests).
- **NFR-5** Landing stays a fully static export — no server features.
