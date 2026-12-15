`plotSubcortical` in Svelte — identical options to the
[core reference](/docs/plots/core/subcortical/), mounted with `<YabPlot>` from
`@yabplot/svelte`.

```bash
pnpm add @yabplot/svelte @yabplot/core svelte
```

```svelte
<script lang="ts">
import { YabPlot } from '@yabplot/svelte';
import { getAtlasRegions } from '@yabplot/core'; // only if prepare needs it

const options = {
    atlas: 'aseg',
    data: { 'Left-Thalamus': 2.0, 'Right-Thalamus': -1.0 },
    cmap: 'coolwarm',
    nanAlpha: 0.25,
    style: 'matte',
    bmesh: 'midthickness',
    };
let visible = $state(false);
</script>

<YabPlot
  kind="subcortical"
  options={options}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
  {#snippet errorFallback(msg)}<div>Plot failed: {msg}</div>{/snippet}
</YabPlot>
```

`options` is the exact object you'd pass to `plotSubcortical` minus the
container; async data assembly (atlas lookups, NIfTI fetches, mesh loading)
belongs in `prepare`, which merges under `options`. Pass a Svelte store for
reactive option updates (plain values are fine for static config). `active`
mounts immediately — useful for tabs; the default path lazy-mounts on scroll to
stay under the browser's WebGL context cap. `onHandle` receives the live
`PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createYabPlot` when you need full control over the markup:

```svelte
<script lang="ts">
import { onDestroy } from 'svelte';
import { createYabPlot } from '@yabplot/svelte';

const { boxRef, containerRef, ready, error, destroy } = createYabPlot({
  kind: 'subcortical',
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

`ready`/`error`/`visible`/`active` are stores (`$ready` auto-subscribes);
`boxRef`/`containerRef` are action callbacks (`use:boxRef`). The plot container
must stay free of rendered children — the library clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes:
[plotSubcortical (core)](/docs/plots/core/subcortical/) ·
[shared options](/docs/reference/options/).
