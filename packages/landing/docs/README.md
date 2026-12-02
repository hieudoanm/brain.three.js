`@brain.three.js/core` renders publication-quality 3D brain figures in the browser — a TypeScript port of [teanijarv/yabplot](https://github.com/teanijarv/yabplot) built on three.js. Six plot functions cover cortical parcellations, vertex-wise stat maps, subcortical structures, connectomes, tractograms and voxelwise volumes; 30 atlases ship bundled. Source: [github.com/hieudoanm/brain.three.js](https://github.com/hieudoanm/brain.three.js).

New here? Start with the [Quickstart](/docs/guides/quickstart/), then browse the live examples in the [gallery](/gallery/).

## Guides

<!-- component:Sections -->

## What you get

- **Six plot functions** — `plotCortical`, `plotVertexwise`, `plotSubcortical`, `plotConnectome`, `plotTracts`, `plotVoxelwise`, each returning a `PlotHandle` (`toPNG()`, `update()`, `dispose()`).
- **30 bundled atlases** — 8 cortical, 6 surface meshes, 8 subcortical, 7 tract atlases, plus colormaps; ~56 MB served as static binaries.
- **Volume pipeline** — NIfTI parsing, trilinear/nearest sampling and marching-tetrahedra extraction all run in Web Workers.
- **Nine render styles** — `default`, `matte`, `sculpted`, `glossy`, `flat`, `toon`, `soft`, `sketch`, plus region-boundary contours and silhouette outlines.
- **Zero runtime deps beyond three.js** — no scene-graph helpers, no UI framework; works in any bundler or plain `<script type="module">`.
- **Framework bindings** — `@brain.three.js/react` (`useBrainPlot` + `BrainPlot`) and `@brain.three.js/solid` (`createBrainPlot` + `BrainPlot`), with per-function examples under _Plot functions → React/Solid_.
