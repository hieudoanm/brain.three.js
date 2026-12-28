`@brain.three.js/core` renders a detailed reference-derived whole-brain atlas in the browser with three.js. The active atlas format is one self-contained `brain.glb`: anatomy, per-structure labels, colors, lookup tables, anatomical coordinates, provenance, and multimodal metadata travel in one file. Source: [github.com/hieudoanm/brain.three.js](https://github.com/hieudoanm/brain.three.js).

New here? Start with the [Quickstart](/docs/guides/quickstart/), then browse the live examples in the [gallery](/gallery/).

## Guides

<!-- component:Sections -->

## What you get

- **`plotBrain`** — detailed anatomical rendering, region-wise scalar data, and multimodal overlays, returning a `PlotHandle` (`toPNG()`, `update()`, `rotate()`, `setRotation()`, `dispose()`).
- **brain.glb** — 283 reference-derived anatomical meshes (141 bilateral structures plus the midline optic chiasm) plus a scalp visualization scaffold.
- **Multimodal coordinates** — EEG electrodes, MEG sensors, fMRI samples, fNIRS optodes, and connectome nodes use anatomical RAS millimetres (`x` right, `y` anterior, `z` superior).
- **Dependency-free GLB loading** — the core parses glTF binary containers, accessors, embedded metadata, mesh indices, positions, colors, and `_REGION` labels directly.
- **Render controls** — multiple orthographic views, camera orbit controls, material styles, anatomical-system filtering, translucent scalp rendering, colorbars, and PNG export.
- **Framework bindings** — `@brain.three.js/react`, `@brain.three.js/solid`, `@brain.three.js/vue`, and `@brain.three.js/svelte`.
- **Shared Python reader** — `packages/libs/python` loads the same packaged `brain.glb` artifact without Python runtime dependencies.

The atlas is intended for visualization development. It is reference-derived but not a clinical, individual-subject, or acquisition-specific model.
