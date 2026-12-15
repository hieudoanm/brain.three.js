`plotTracts` in Solid — identical options to the
[core reference](/docs/plots/core/tracts/), mounted with `<YabPlot>` from
`@yabplot/solid`.

```bash
pnpm add @yabplot/solid @yabplot/core solid-js
```

```tsx
import { YabPlot } from '@yabplot/solid';
import { getAtlasRegions } from '@yabplot/core'; // only if prepare needs it

<YabPlot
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
  active={visible()}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotTracts` minus the container;
async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in
`prepare`, which merges under `options`. Every option also accepts an accessor
for reactivity. `active` mounts immediately — useful for tabs; the default path
lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle`
receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createYabPlot` when you need full control over the markup:

```tsx
import { createYabPlot } from '@yabplot/solid';
import { Show } from 'solid-js';

function TractsPlot() {
  const { boxRef, containerRef, ready, error } = createYabPlot({
    kind: 'tracts',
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
[plotTracts (core)](/docs/plots/core/tracts/) ·
[shared options](/docs/reference/options/).
