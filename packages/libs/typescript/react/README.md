# @brain.three.js/react

React bindings for [`@brain.three.js/core`](../core) — hooks and a thin host component for independent GLB brain atlas visualizations; all styling is yours.

```tsx
import { BrainPlot } from '@brain.three.js/react';

<BrainPlot
  kind="cortical"
  options={{ atlas: 'brainthree20', data, cmap: 'coolwarm' }}
  active={selected}
  fallback={<div>Rendering…</div>}
/>;
```

`useBrainPlot({ kind, options, prepare, assets, active, onHandle })` returns `{ boxRef, containerRef, ready, error, visible }` for fully custom hosts.

Asset base: pass `assets={{ baseUrl }}` — see `@brain.three.js/core` docs.
