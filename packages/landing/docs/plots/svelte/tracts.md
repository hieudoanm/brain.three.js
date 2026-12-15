`plotTracts` in Svelte — identical options to the
[core reference](/docs/plots/core/tracts/), mounted with `<YabPlot>` from
`@yabplot/svelte`.

```bash
pnpm add @yabplot/svelte @yabplot/core svelte
```

```svelte
<script lang="ts">
import { YabPlot } from '@yabplot/svelte';
import { getAtlasRegions } from '@yabplot/core'; // only if prepare needs it

const options = {
    atlas: 'xtract_tiny',
    cmap: 'coolwarm',
    alpha: 0.9,
    tractKwargs: { lineWidth: 1.5 },
    views: ['left_lateral', 'superior', 'right_lateral'],
    };
const prepare = async () => {
    const names = await getAtlasRegions('xtract_tiny', 'tracts');
    // one scalar per tract — or per-point arrays for vertex colouring
    const data = Object.fromEntries(
      names.map((name, i) => [name, Math.sin(i * 1.7)])
    );
    return { data };
  };
let visible = $state(false);
</script>

<YabPlot
  kind="tracts"
  assets={{ baseUrl }}
  options={options}
  prepare={prepare}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
  {#snippet errorFallback(msg)}<div>Plot failed: {msg}</div>{/snippet}
</YabPlot>
```

`options` is the exact object you'd pass to `plotTracts` minus the container;
async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in
`prepare`, which merges under `options`. Pass a Svelte store for reactive option
updates (plain values are fine for static config). `active` mounts immediately —
useful for tabs; the default path lazy-mounts on scroll to stay under the
browser's WebGL context cap. `onHandle` receives the live `PlotHandle`
(`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `createYabPlot` when you need full control over the markup:

```svelte
<script lang="ts">
import { onDestroy } from 'svelte';
import { createYabPlot } from '@yabplot/svelte';

const { boxRef, containerRef, ready, error, destroy } = createYabPlot({
  kind: 'tracts',
  options: { /* same as above */ },
    async () => {
        const names = await getAtlasRegions('xtract_tiny', 'tracts');
        // one scalar per tract — or per-point arrays for vertex colouring
        const data = Object.fromEntries(
          names.map((name, i) => [name, Math.sin(i * 1.7)])
        );
        return { data };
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

`ready`/`error`/`visible`/`active` are stores (`$ready` auto-subscribes);
`boxRef`/`containerRef` are action callbacks (`use:boxRef`). The plot container
must stay free of rendered children — the library clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes:
[plotTracts (core)](/docs/plots/core/tracts/) ·
[shared options](/docs/reference/options/).
