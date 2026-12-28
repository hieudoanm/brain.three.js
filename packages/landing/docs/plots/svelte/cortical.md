`plotCortical` in Svelte — identical options to the [core reference](/docs/plots/core/cortical/), mounted with `<BrainPlot>` from `@brain.three.js/svelte`.

```bash
pnpm add @brain.three.js/svelte @brain.three.js/core svelte
```

```svelte
<script lang="ts">
import { BrainPlot } from '@brain.three.js/svelte';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

const options = {
    atlas: 'brainthree20',
    data: { L_sensorimotor: 1.2, L_superior_parietal: -0.8 },
    cmap: 'coolwarm',
    style: 'sculpted',
    views: ['left_lateral', 'right_lateral'],
    };
let visible = $state(false);
</script>

<BrainPlot
  kind="cortical"
  options={options}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
  {#snippet errorFallback(msg)}<div>Plot failed: {msg}</div>{/snippet}
</BrainPlot>
```

`options` is the exact object you'd pass to `plotCortical` minus the container; async data assembly (atlas lookups, atlas lookups) belongs in `prepare`, which merges under `options`. Pass a Svelte store for reactive option updates (plain values are fine for static config). `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createBrainPlot` when you need full control over the markup:

```svelte
<script lang="ts">
import { onDestroy } from 'svelte';
import { createBrainPlot } from '@brain.three.js/svelte';

const { boxRef, containerRef, ready, error, destroy } = createBrainPlot({
  kind: 'cortical',
  options: { /* same as above */ },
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

Full option tables, data forms and implementation notes: [plotCortical (core)](/docs/plots/core/cortical/) · [shared options](/docs/reference/options/).
