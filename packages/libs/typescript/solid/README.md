# @brain.three.js/solid

Solid bindings for [`@brain.three.js/core`](../core) — primitives and a thin host component for independent multimodal brain atlas visualizations; all styling is yours.

```tsx
import { BrainPlot } from '@brain.three.js/solid';

<BrainPlot
  kind="brain"
  options={{ atlas: 'brain', systems: ['cortical'], data, cmap: 'coolwarm' }}
  active={selected()}
  fallback={<div>Rendering…</div>}
/>;
```

`createBrainPlot({ kind, options, prepare, assets, active, onHandle })` returns `{ boxRef, containerRef, ready, error, visible }` for fully custom hosts — `ready`/`error`/`visible` are Solid accessors, `boxRef`/`containerRef` are `ref` callbacks. Every option also accepts an accessor for reactivity (except `prepare`/`onHandle`, which are function-typed plain values).

Asset base: pass `assets={{ baseUrl }}` — see `@brain.three.js/core` docs. Multimodal overlay coordinates use anatomical RAS millimetres.
