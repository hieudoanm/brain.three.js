# @brain.three.js/svelte

Svelte bindings for [`@brain.three.js/core`](../core). Actions and a thin host component; all styling is yours.

```svelte
<script lang="ts">
import { BrainPlot } from '@brain.three.js/svelte';
</script>

<BrainPlot
  kind="brain"
  options={{ atlas: 'brain', systems: ['cortical'], data, cmap: 'coolwarm' }}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
</BrainPlot>
```

`createBrainPlot({ kind, options, prepare, assets, active, onHandle })` returns `{ boxRef, containerRef, ready, error, visible, active, destroy }` for fully custom hosts — the states are Svelte stores (`$ready`, `$error`, `$visible`, `$active` auto-subscribe in components), `boxRef`/`containerRef` are action callbacks (`use:boxRef`). Options accept stores for reactive updates (except `prepare`/`onHandle`, which are function-typed plain values); call `destroy()` from `onDestroy` when not using `<BrainPlot>`.

Asset base: pass `assets={{ baseUrl }}` — see `@brain.three.js/core` docs. Multimodal overlay coordinates use anatomical RAS millimetres.
