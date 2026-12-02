`plotConnectome` in React — identical options to the [core reference](/docs/plots/core/connectome/), mounted with `<BrainPlot>` from `@brain.three.js/react`.

```bash
pnpm add @brain.three.js/react @brain.three.js/core
```

```tsx
import { BrainPlot } from '@brain.three.js/react';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

<BrainPlot
  kind="connectome"
  assets={{ baseUrl }}
  options={{
    atlas: 'aparc',
    nodeColor: 'strength',
    nodeSize: 'strength',
    edgeThreshold: '95%',
    edgeCmap: 'viridis',
    edgeAlpha: 0.6,
  }}
  prepare={async () => {
    const names = await getAtlasRegions('aparc', 'cortical');
    const n = names.length;
    // n×n connectivity — symmetric, zero diagonal
    const matrix = names.map((_, i) =>
      names.map((_, j) => (i === j ? 0 : connectivity[i][j]))
    );
    return { matrix };
  }}
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotConnectome` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useBrainPlot` when you need full control over the markup:

```tsx
import { useBrainPlot } from '@brain.three.js/react';

function ConnectomePlot() {
  const { boxRef, containerRef, ready, error } = useBrainPlot({
    kind: 'connectome',
    options: {/* same as above */},
    prepare,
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

Full option tables, data forms and Python-parity notes: [plotConnectome (core)](/docs/plots/core/connectome/) · [shared options](/docs/reference/options/).
