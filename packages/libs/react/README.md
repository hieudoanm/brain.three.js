# @yabplot/react

React bindings for [`@yabplot/core`](../core) — the yabplot.js port. Hooks and a
thin host component; all styling is yours.

```tsx
import { YabPlot } from '@yabplot/react';

<YabPlot
  kind="cortical"
  options={{ atlas: 'schaefer100', data, cmap: 'coolwarm' }}
  active={selected}
  fallback={<div>Rendering…</div>}
/>;
```

`useYabPlot({ kind, options, prepare, assets, active, onHandle })` returns
`{ boxRef, containerRef, ready, error, visible }` for fully custom hosts.

Asset base: pass `assets={{ baseUrl }}` — see `@yabplot/core` docs.
