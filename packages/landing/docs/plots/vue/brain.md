`plotBrain` in Vue — identical options to the [core reference](/docs/plots/core/brain/), mounted with `<BrainPlot>` from `@brain.three.js/vue`.

```bash
pnpm add @brain.three.js/vue @brain.three.js/core
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { BrainPlot } from '@brain.three.js/vue';

const visible = ref(false);
const assets = { baseUrl: '/brain-assets/' };
const options = {
  atlas: 'brain',
  systems: ['cortical'],
  data: { L_precentral_gyrus: 1.8, L_postcentral_gyrus: 0.9 },
  cmap: 'coolwarm',
  style: 'sculpted',
  views: ['left_lateral', 'right_lateral'],
};
</script>

<template>
  <BrainPlot kind="brain" :assets="assets" :options="options" :active="visible">
    <template #fallback><div>Rendering…</div></template>
    <template #error="msg"
      ><div>Plot failed: {{ msg }}</div></template
    >
  </BrainPlot>
</template>
```

Options may be refs, getters, or plain values. Multimodal positions use anatomical RAS millimetres.

Serve `brain.glb` as `/brain-assets/models/brain.glb` or adjust the `assets` base URL.
