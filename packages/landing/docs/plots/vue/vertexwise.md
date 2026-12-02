`plotVertexwise` in Vue — identical options to the [core reference](/docs/plots/core/vertexwise/), mounted with `<BrainPlot>` from `@brain.three.js/vue`.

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
  scalars: 'Data',
  cmap: 'coolwarm',
  vminmax: [-2, 2],
  style: 'matte',
  views: ['left_lateral', 'superior', 'right_lateral'],
};
const prepare = async () => {
  // lh/rh VertexMesh — see the core reference for the shape
  const { lh, rh } = await loadVertexMeshes();
  return { lh, rh };
};
</script>

<template>
  <BrainPlot
    kind="vertexwise"
    :options="options"
    :prepare="prepare"
    :active="visible">
    <template #fallback><div>Rendering…</div></template>
    <template #error="msg"
      ><div>Plot failed: {{ msg }}</div></template
    >
  </BrainPlot>
</template>
```

`options` is the exact object you'd pass to `plotVertexwise` minus the container; async data assembly (atlas lookups, NIfTI fetches, mesh loading) belongs in `prepare`, which merges under `options`. Options accept refs or getters for reactivity (except `prepare`/`onHandle`, plain functions). `active` mounts immediately — useful for tabs; the default path lazy-mounts on scroll to stay under the browser's WebGL context cap. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

## Custom host

Drop down to `useBrainPlot` when you need full control over the markup:

```vue
<script setup lang="ts">
import { useBrainPlot } from '@brain.three.js/vue';

const { boxRef, containerRef, ready, error } = useBrainPlot({
  kind: 'vertexwise',
  options: { /* same as above */ },
    async () => {
        // lh/rh VertexMesh — see the core reference for the shape
        const { lh, rh } = await loadVertexMeshes();
        return { lh, rh };
      },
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

Full option tables, data forms and Python-parity notes: [plotVertexwise (core)](/docs/plots/core/vertexwise/) · [shared options](/docs/reference/options/).
