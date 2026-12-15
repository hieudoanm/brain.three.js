`plotVoxelwise` in React — identical options to the
[core reference](/docs/plots/core/voxelwise/), mounted with `<YabPlot>` from
`@yabplot/react`.

```bash
pnpm add @yabplot/react @yabplot/core
```

```tsx
import { YabPlot } from '@yabplot/react';
import { getAtlasRegions } from '@yabplot/core'; // only if prepare needs it

<YabPlot
  kind="voxelwise"
  options={{
    threshold: '85%',
    nLevels: 12,
    cmap: 'coolwarm',
    ignoreBmesh: true,
    bmesh: 'midthickness',
    bmeshAlpha: 0.15,
  }}
  prepare={async () => {
    // NiftiSource: URL | ArrayBuffer | Uint8Array | Blob
    const nii = await (await fetch('/statmap.nii.gz')).arrayBuffer();
    return { nii };
  }}
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`options` is the exact object you'd pass to `plotVoxelwise` minus the container;
async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in
`prepare`, which merges under `options`. `active` mounts immediately — useful
for tabs; the default path lazy-mounts on scroll to stay under the browser's
WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`,
`update()`, `dispose()`).

## Custom host

Drop down to `useYabPlot` when you need full control over the markup:

```tsx
import { useYabPlot } from '@yabplot/react';

function VoxelwisePlot() {
  const { boxRef, containerRef, ready, error } = useYabPlot({
    kind: 'voxelwise',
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
[plotVoxelwise (core)](/docs/plots/core/voxelwise/) ·
[shared options](/docs/reference/options/).
