# @yabplot/vue

Vue bindings for [`@yabplot/core`](../core) — the yabplot.js port. Composable
and component; all styling is yours.

```vue
<script setup lang="ts">
import { YabPlot } from '@yabplot/vue';
const visible = ref(false);
</script>

<template>
  <YabPlot
    kind="cortical"
    :options="{ atlas: 'schaefer100', data, cmap: 'coolwarm' }"
    :active="visible">
    <template #fallback><div>Rendering…</div></template>
  </YabPlot>
</template>
```

`useYabPlot({ kind, options, prepare, assets, active, onHandle })` returns
`{ boxRef, containerRef, ready, error, visible }` for fully custom hosts — refs
are shallow refs, `boxRef`/`containerRef` are function refs (`:ref="boxRef"`).
Every option accepts a ref or getter for reactivity (except
`prepare`/`onHandle`, which are function-typed plain values).

Asset base: pass `assets={{ baseUrl }}` — see `@yabplot/core` docs.
