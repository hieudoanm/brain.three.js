`plotSubcortical` in Vue — identical options to the [core reference](/docs/plots/core/subcortical/), mounted with `<BrainPlot>` from `@brain.three.js/vue`.

```bash
pnpm add @brain.three.js/vue @brain.three.js/core
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { BrainPlot } from '@brain.three.js/vue';
import { getAtlasRegions } from '@brain.three.js/core'; // only if prepare needs it

const visible = ref(false);
const options = {
  atlas: 'aseg',
  data: { 'Left-Thalamus': 2.0, 'Right-Thalamus': -1.0 },
  cmap: 'coolwarm',
  nanAlpha: 0.25,
  style: 'matte',
  bmesh: 'midthickness',
};
</script>

<template>
  <BrainPlot kind="subcortical" :options="options" :active="visible">
    <template #fallback><div>Rendering…</div></template>
    <template #error="msg"
      ><div>Plot failed: {{ msg }}</div></template
    >
  </BrainPlot>
</template>
```

`options` is the exact object you'd pass to `plotSubcortical` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. Options accept refs or getters for reactivity (except `prepare`/`onHandle`, plain functions). `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useBrainPlot` when you need full control over the markup:

```vue
<script setup lang="ts">
import { useBrainPlot } from '@brain.three.js/vue';

const { boxRef, containerRef, ready, error } = useBrainPlot({
  kind: 'subcortical',
  options: {/* same as above */},
});
</script>

<template>
  <div :ref="boxRef" style="position: relative">
    <div :ref="containerRef" />
    <div v-if="!ready && !error">Rendering…</div>
    <div v-if="error">{{ error }}</div>
  </div>
</template>
```

`ready`/`error`/`visible` are shallow refs; `boxRef`/`containerRef` are function refs. The plot container must stay free of rendered children — the library clears it with `innerHTML=''`.

Full option tables, data forms and Python-parity notes: [plotSubcortical (core)](/docs/plots/core/subcortical/) · [shared options](/docs/reference/options/).
