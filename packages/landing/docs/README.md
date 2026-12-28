`@brain.three.js/core` renders independent Blender-generated brain atlases in the browser with three.js. The active atlas format is a self-contained GLB: geometry, per-vertex region labels, colors, lookup tables, units, and provenance metadata travel in one file. Source: [github.com/hieudoanm/brain.three.js](https://github.com/hieudoanm/brain.three.js).

New here? Start with the [Quickstart](/docs/guides/quickstart/), then browse the live examples in the [gallery](/gallery/).

## Guides

<!-- component:Sections -->

## What you get

- **`plotCortical`** — categorical atlas rendering and continuous region-wise data mapping, returning a `PlotHandle` (`toPNG()`, `update()`, `dispose()`).
- **brainthree20** — a 20-region bilateral cortical macro-atlas generated procedurally in Blender and distributed as `brainthree20.glb`.
- **Dependency-free GLB loading** — the core parses glTF binary containers, accessors, embedded metadata, mesh indices, positions, and `_REGION` labels directly.
- **Render controls** — multiple orthographic views, nine material styles, region boundary contours, silhouette outlines, blur/sharp vertex processing, colorbars, and PNG export.
- **Framework bindings** — `@brain.three.js/react`, `@brain.three.js/solid`, `@brain.three.js/vue`, and `@brain.three.js/svelte`.
- **Shared Python reader** — `packages/libs/python` loads the same packaged brainthree20 GLB artifact without Python dependencies.

The historical yabplot-compatible port is no longer part of the active library. brainthree20 is stylized and procedural; it is not an anatomically validated scientific atlas.
