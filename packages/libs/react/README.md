# @brain.three.js/react

React bindings for [`@brain.three.js/core`](../core) — the yabplot port. Hooks and a thin host component; all styling is yours.

```tsx
import { BrainPlot } from '@brain.three.js/react';

<BrainPlot
  kind="cortical"
  options={{ atlas: 'schaefer100', data, cmap: 'coolwarm' }}
  active={selected}
  fallback={<div>Rendering…</div>}
/>;
```

`useBrainPlot({ kind, options, prepare, assets, active, onHandle })` returns `{ boxRef, containerRef, ready, error, visible }` for fully custom hosts.

Asset base: pass `assets={{ baseUrl }}` — see `@brain.three.js/core` docs.
