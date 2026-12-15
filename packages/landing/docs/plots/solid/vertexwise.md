`plotVertexwise` in Solid — identical options to the
[core reference](/docs/plots/core/vertexwise/), mounted with `<YabPlot>` from
`@yabplot/solid`.

```bash
pnpm add @yabplot/solid @yabplot/core solid-js
```

```tsx
import { YabPlot } from '@yabplot/solid';
import { getAtlasRegions } from '@yabplot/core'; // only if prepare needs it

<YabPlot
  kind="vertexwise"
  options={{
    scalars: 'Data',
    cmap: 'coolwarm',
    vminmax: [-2, 2],
    style: 'matte',
    views: ['left_lateral', 'superior', 'right_lateral'],
  }}
  prepare={async () => {
    // lh/rh VertexMesh — see the core reference for the shape
    const { lh, rh } = await loadVertexMeshes();
    return { lh, rh };
  }}
  active={visible()}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotVertexwise` minus the
container; async data assembly (atlas lookups, NIfTI fetches, mesh loading)
belongs in `prepare`, which merges under `options`. Every option also accepts an
accessor for reactivity. `active` mounts immediately — useful for tabs; the
default path lazy-mounts on scroll to stay under the browser's WebGL context
cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`,
`dispose()`).

## Custom host

Drop down to `createYabPlot` when you need full control over the markup:

```tsx
import { createYabPlot } from '@yabplot/solid';
import { Show } from 'solid-js';

function VertexwisePlot() {
  const { boxRef, containerRef, ready, error } = createYabPlot({
    kind: 'vertexwise',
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

`ready`/`error`/`visible` are accessors; `boxRef`/`containerRef` are `ref`
callbacks. The plot container must stay free of JSX children — the library
clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes:
[plotVertexwise (core)](/docs/plots/core/vertexwise/) ·
[shared options](/docs/reference/options/).
