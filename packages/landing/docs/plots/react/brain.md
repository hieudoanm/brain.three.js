`plotBrain` in React — identical options to the [core reference](/docs/plots/core/brain/), mounted with `<BrainPlot>` from `@brain.three.js/react`.

```bash
pnpm add @brain.three.js/react @brain.three.js/core
```

```tsx
import { BrainPlot } from '@brain.three.js/react';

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
  active={visible}
  fallback={<div>Rendering…</div>}
  errorFallback={(msg) => <div>Plot failed: {msg}</div>}
/>;
```

`prepare` can asynchronously assemble sensor coordinates or imaging arrays. It must return plain serializable options; EEG/MEG/fMRI/fNIRS/connectome positions use anatomical RAS millimetres. `onHandle` receives the live `PlotHandle` (`toPNG()`, `update()`, `dispose()`).

Serve `brain.glb` as `/brain-assets/models/brain.glb` or adjust the `assets` base URL.
