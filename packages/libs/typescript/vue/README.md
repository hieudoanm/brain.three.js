# @brain.three.js/vue

Vue bindings for [`@brain.three.js/core`](../core) — a composable and thin host component for independent multimodal brain atlas visualizations; all styling is yours.

```vue
<script setup lang="ts">
import { BrainPlot } from '@brain.three.js/vue';
const visible = ref(false);
</script>

<template>
  <BrainPlot
    kind="brain"
    :options="{ atlas: 'brain', systems: ['cortical'], data, cmap: 'coolwarm' }"
    :active="visible">
    <template #fallback><div>Rendering…</div></template>
  </BrainPlot>
</template>
```

`useBrainPlot({ kind, options, prepare, assets, active, onHandle })` returns `{ boxRef, containerRef, ready, error, visible }` for fully custom hosts — refs are shallow refs, `boxRef`/`containerRef` are function refs (`:ref="boxRef"`). Every option accepts a ref or getter for reactivity (except `prepare`/`onHandle`, which are function-typed plain values).

Asset base: pass `assets={{ baseUrl }}` — see `@brain.three.js/core` docs. Multimodal overlay coordinates use anatomical RAS millimetres.
