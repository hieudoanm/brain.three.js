From zero to a rendered brain figure. You need a bundler (Vite, Next.js, webpack — anything that resolves npm packages) and a DOM element to draw into.

## Install

```bash
pnpm add @brain.three.js/core three
# optional bindings:
pnpm add @brain.three.js/react   # or solid / vue / svelte
```

The package ships prebuilt ESM plus the small GLB atlas asset. `three` is external and should be installed by the application.

## First plot

```ts
import { plotCortical } from '@brain.three.js/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'brainthree20',
  data: {
    L_sensorimotor: 1.2,
    R_sensorimotor: 0.8,
    L_frontal_pole: -0.5,
  },
  cmap: 'coolwarm',
  style: 'sculpted',
  views: ['left_lateral', 'right_lateral'],
});

const png = await handle.toPNG(); // PNG data URL including the colorbar
handle.dispose(); // free the WebGL context when done
```

Omit `data` for a categorical atlas view — one LUT colour per region.

## Assets

The GLB is fetched over HTTP at runtime rather than embedded in the JavaScript bundle. The default resolution expects `models/brainthree20.glb` under the package's `assets/` directory. For custom hosting or a deployment `basePath`, pass an explicit base URL:

```ts
plotCortical(el, {
  atlas: 'brainthree20',
  assets: { baseUrl: '/brain-assets/' },
});
```

That directory must contain `models/brainthree20.glb`.

## Next steps

- Full rendering options: [plotCortical](/docs/plots/core/cortical/)
- Shared view/style options: [shared options](/docs/reference/options/)
- Atlas structure and caveats: [Atlases & data](/docs/reference/atlases/)
- Live examples: the [gallery](/gallery/)
