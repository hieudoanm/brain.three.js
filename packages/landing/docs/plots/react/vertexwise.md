`plotVertexwise` in React — identical options to the
[core reference](/docs/plots/core/vertexwise/), mounted with `<YabPlot>` from
`@yabplot/react`.

```bash
pnpm add @yabplot/react @yabplot/core
```

```tsx
import { YabPlot } from '@yabplot/react';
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
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotVertexwise` minus the
container; async data assembly (atlas lookups, NIfTI fetches, mesh loading)
belongs in `prepare`, which merges under `options`. `active` mounts immediately
— useful for tabs; the default path lazy-mounts on scroll to stay under the
browser's WebGL context cap. `onHandle` receives the live `PlotHandle`
(`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useYabPlot` when you need full control over the markup:

```tsx
import { useYabPlot } from '@yabplot/react';

function VertexwisePlot() {
  const { boxRef, containerRef, ready, error } = useYabPlot({
    kind: 'vertexwise',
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

The plot container must stay free of React children — the library clears it with
`innerHTML=''`.

Full option tables, data forms and Python-parity notes:
[plotVertexwise (core)](/docs/plots/core/vertexwise/) ·
[shared options](/docs/reference/options/).
