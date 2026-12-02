`plotTracts` in React — identical options to the [core reference](/docs/plots/core/tracts/), mounted with `<BrainPlot>` from `@brain.three.js/react`.

```bash
pnpm add @brain.three.js/react @brain.three.js/core
```

```tsx
import { BrainPlot } from '@brain.three.js/react';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

<BrainPlot
  kind="tracts"
  assets={{ baseUrl }}
  options={{
    atlas: 'xtract_tiny',
    cmap: 'coolwarm',
    alpha: 0.9,
    tractKwargs: { lineWidth: 1.5 },
    views: ['left_lateral', 'superior', 'right_lateral'],
  }}
  prepare={async () => {
    const names = await getAtlasRegions('xtract_tiny', 'tracts');
    // one scalar per tract — or per-point arrays for vertex colouring
    const data = Object.fromEntries(
      names.map((name, i) => [name, Math.sin(i * 1.7)])
    );
    return { data };
  }}
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotTracts` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useBrainPlot` when you need full control over the markup:

```tsx
import { useBrainPlot } from '@brain.three.js/react';

function TractsPlot() {
  const { boxRef, containerRef, ready, error } = useBrainPlot({
    kind: 'tracts',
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

Full option tables, data forms and Python-parity notes: [plotTracts (core)](/docs/plots/core/tracts/) · [shared options](/docs/reference/options/).
