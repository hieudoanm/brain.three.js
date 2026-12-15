# @yabplot/svelte

Svelte bindings for [`@yabplot/core`](../core) — the yabplot.js port. Actions
and a thin host component; all styling is yours.

```svelte
<script lang="ts">
import { YabPlot } from '@yabplot/svelte';
</script>

<YabPlot
  kind="cortical"
  options={{ atlas: 'schaefer100', data, cmap: 'coolwarm' }}
  active={visible}
>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
</YabPlot>
```

`createYabPlot({ kind, options, prepare, assets, active, onHandle })` returns
`{ boxRef, containerRef, ready, error, visible, active, destroy }` for fully
custom hosts — the states are Svelte stores (`$ready`, `$error`, `$visible`,
`$active` auto-subscribe in components), `boxRef`/`containerRef` are action
callbacks (`use:boxRef`). Options accept stores for reactive updates (except
`prepare`/`onHandle`, which are function-typed plain values); call `destroy()`
from `onDestroy` when not using `<YabPlot>`.

Asset base: pass `assets={{ baseUrl }}` — see `@yabplot/core` docs.
