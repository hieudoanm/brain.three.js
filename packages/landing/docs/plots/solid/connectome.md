`plotConnectome` in Solid — identical options to the [core reference](/docs/plots/core/connectome/), mounted with `<BrainPlot>` from `@brain.three.js/solid`.

```bash
pnpm add @brain.three.js/solid @brain.three.js/core solid-js
```

```tsx
import { BrainPlot } from '@brain.three.js/solid';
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
  active={visible()}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotConnectome` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. Every option also accepts an accessor for reactivity. `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createBrainPlot` when you need full control over the markup:

```tsx
import { createBrainPlot } from '@brain.three.js/solid';
import { Show } from 'solid-js';

function ConnectomePlot() {
  const { boxRef, containerRef, ready, error } = createBrainPlot({
    kind: 'connectome',
    options: {/* same as above */},
    prepare,
  });
  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <div ref={containerRef} />
      <Show when={!ready() && !error()}>
        <div>Rendering…</div>
      </Show>
      <Show when={error()}>{(e) => <div>{e()}</div>}</Show>
    </div>
  );
}
```

`ready`/`error`/`visible` are accessors; `boxRef`/`containerRef` are `ref` callbacks. The plot container must stay free of JSX children — the library clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes: [plotConnectome (core)](/docs/plots/core/connectome/) · [shared options](/docs/reference/options/).
