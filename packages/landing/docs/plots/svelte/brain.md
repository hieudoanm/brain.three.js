`plotBrain` in Svelte — identical options to the [core reference](/docs/plots/core/brain/), mounted with `<BrainPlot>` from `@brain.three.js/svelte`.

```bash
pnpm add @brain.three.js/svelte @brain.three.js/core svelte
```

```svelte
<script lang="ts">
import { BrainPlot } from '@brain.three.js/svelte';

const assets = { baseUrl: '/brain-assets/' };
const options = {
  atlas: 'brain',
  systems: ['cortical'],
  data: { L_precentral_gyrus: 1.8, L_postcentral_gyrus: 0.9 },
  cmap: 'coolwarm',
  style: 'sculpted',
  views: ['left_lateral', 'right_lateral'],
};
let visible = $state(false);
</script>

<BrainPlot kind="brain" assets={assets} options={options} active={visible}>
  {#snippet fallback()}<div>Rendering…</div>{/snippet}
  {#snippet errorFallback(msg)}<div>Plot failed: {msg}</div>{/snippet}
</BrainPlot>
```

Options may be plain values or readable stores. `prepare` can asynchronously assemble coregistered multimodal coordinates.

Serve `brain.glb` as `/brain-assets/models/brain.glb` or adjust the `assets` base URL.
