`plotBrain` in Solid — identical options to the [core reference](/docs/plots/core/brain/), mounted with `<BrainPlot>` from `@brain.three.js/solid`.

```bash
pnpm add @brain.three.js/solid @brain.three.js/core solid-js
```

```tsx
import { BrainPlot } from '@brain.three.js/solid';

<BrainPlot
  kind="brain"
  assets={{ baseUrl: '/brain-assets/' }}
  options={{
    atlas: 'brain',
    systems: ['cortical'],
    data: { L_precentral_gyrus: 1.8, L_postcentral_gyrus: 0.9 },
    cmap: 'coolwarm',
    style: 'sculpted',
    views: ['left_lateral', 'right_lateral'],
  }}
  active={visible()}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

Options may be plain values or accessors. `prepare` is the right place to assemble coregistered sensor positions or imaging arrays.

Serve `brain.glb` as `/brain-assets/models/brain.glb` or adjust the `assets` base URL.
