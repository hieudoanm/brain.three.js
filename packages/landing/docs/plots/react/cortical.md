`plotCortical` in React — identical options to the [core reference](/docs/plots/core/cortical/), mounted with `<BrainPlot>` from `@brain.three.js/react`.

```bash
pnpm add @brain.three.js/react @brain.three.js/core
```

```tsx
import { BrainPlot } from '@brain.three.js/react';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

<BrainPlot
  kind="cortical"
  options={{
    atlas: 'brainthree20',
    data: { L_sensorimotor: 1.2, L_superior_parietal: -0.8 },
    cmap: 'coolwarm',
    style: 'sculpted',
    views: ['left_lateral', 'right_lateral'],
  }}
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotCortical` minus the container; async data assembly (atlas lookups, atlas lookups) belongs in `prepare`, which merges under `options`. `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useBrainPlot` when you need full control over the markup:

```tsx
import { useBrainPlot } from '@brain.three.js/react';

function CorticalPlot() {
  const { boxRef, containerRef, ready, error } = useBrainPlot({
    kind: 'cortical',
    options: {/* same as above */},
  });
  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <div ref={containerRef} />
      {!ready && !error && <div>Rendering…</div>}
      {error && <div>{error}</div>}
    </div>
  );
}
```

The plot container must stay free of React children — the library clears it with `innerHTML=''`.

Full option tables, data forms and implementation notes: [plotCortical (core)](/docs/plots/core/cortical/) · [shared options](/docs/reference/options/).
