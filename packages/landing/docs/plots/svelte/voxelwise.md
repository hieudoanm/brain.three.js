`plotVoxelwise` in Svelte — identical options to the [core reference](/docs/plots/core/voxelwise/), mounted with `<BrainPlot>` from `@brain.three.js/svelte`.

```bash
pnpm add @brain.three.js/svelte @brain.three.js/core svelte
```

```svelte
<script lang="ts">
import { BrainPlot } from '@brain.three.js/svelte';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

const options = {
    threshold: '85%',
    nLevels: 12,
    cmap: 'coolwarm',
    ignoreBmesh: true,
    bmesh: 'midthickness',
    bmeshAlpha: 0.15,
    };
const prepare = async () => {
    // NiftiSource: URL | ArrayBuffer | Uint8Array | Blob
    const nii = await (await fetch('/statmap.nii.gz')).arrayBuffer();
    return { nii };
  };
let visible = $state(false);
</script>

<BrainPlot
  kind="voxelwise"
  options={options}
  prepare={prepare}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
  {#snippet errorFallback(msg)}<div>Plot failed: {msg}</div>{/snippet}
</BrainPlot>
```

`options` is the exact object you'd pass to `plotVoxelwise` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. Pass a Svelte store for reactive option updates (plain values are fine for static config). `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createBrainPlot` when you need full control over the markup:

```svelte
<script lang="ts">
import { onDestroy } from 'svelte';
import { createBrainPlot } from '@brain.three.js/svelte';

const { boxRef, containerRef, ready, error, destroy } = createBrainPlot({
  kind: 'voxelwise',
  options: { /* same as above */ },
    async () => {
        // NiftiSource: URL | ArrayBuffer | Uint8Array | Blob
        const nii = await (await fetch('/statmap.nii.gz')).arrayBuffer();
        return { nii };
      },
});
onDestroy(destroy);
</script>

<div use:boxRef style="position: relative">
  <div use:containerRef></div>
  {#if !$ready && !$error}<div>Rendering…</div>{/if}
  {#if $error}<div>{$error}</div>{/if}
</div>
```

`ready`/`error`/`visible`/`active` are stores (`$ready` auto-subscribes); `boxRef`/`containerRef` are action callbacks (`use:boxRef`). The plot container must stay free of rendered children — the library clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes: [plotVoxelwise (core)](/docs/plots/core/voxelwise/) · [shared options](/docs/reference/options/).
