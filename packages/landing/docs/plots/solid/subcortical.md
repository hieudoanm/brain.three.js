`plotSubcortical` in Solid — identical options to the [core reference](/docs/plots/core/subcortical/), mounted with `<BrainPlot>` from `@brain.three.js/solid`.

```bash
pnpm add @brain.three.js/solid @brain.three.js/core solid-js
```

```tsx
import { BrainPlot } from '@brain.three.js/solid';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

<BrainPlot
  kind="subcortical"
  options={{
    atlas: 'aseg',
    data: { 'Left-Thalamus': 2.0, 'Right-Thalamus': -1.0 },
    cmap: 'coolwarm',
    nanAlpha: 0.25,
    style: 'matte',
    bmesh: 'midthickness',
  }}
  active={visible()}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotSubcortical` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. Every option also accepts an accessor for reactivity. `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createBrainPlot` when you need full control over the markup:

```tsx
import { createBrainPlot } from '@brain.three.js/solid';
import { Show } from 'solid-js';

function SubcorticalPlot() {
  const { boxRef, containerRef, ready, error } = createBrainPlot({
    kind: 'subcortical',
    options: {/* same as above */},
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

Full option tables, data forms and Python-parity notes: [plotSubcortical (core)](/docs/plots/core/subcortical/) · [shared options](/docs/reference/options/).
