# @yabplot/solid

Solid bindings for [`@yabplot/core`](../core) — the yabplot.js port. Primitives
and a thin host component; all styling is yours.

```tsx
import { YabPlot } from '@yabplot/solid';

<YabPlot
  kind="cortical"
  options={{ atlas: 'schaefer100', data, cmap: 'coolwarm' }}
  active={selected()}
  fallback={<div>Rendering…</div>}
/>;
```

`createYabPlot({ kind, options, prepare, assets, active, onHandle })` returns
`{ boxRef, containerRef, ready, error, visible }` for fully custom hosts —
`ready`/`error`/`visible` are Solid accessors, `boxRef`/`containerRef` are `ref`
callbacks. Every option also accepts an accessor for reactivity (except
`prepare`/`onHandle`, which are function-typed plain values).

Asset base: pass `assets={{ baseUrl }}` — see `@yabplot/core` docs.
