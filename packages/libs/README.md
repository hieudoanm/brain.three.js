# @yabplot/* — brain visualization libraries

The `@yabplot/*` packages are a TypeScript port of
[teanijarv/yabplot](https://github.com/teanijarv/yabplot): publication-quality
3D brain figures that run entirely in the browser on three.js.

| Package              | What it is                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [`core/`](core/)     | `@yabplot/core` — the library: six plot functions, 30 bundled atlases, Web Worker volume pipeline. Framework-free ESM. |
| [`react/`](react/)   | `@yabplot/react` — `useYabPlot` hook + unstyled `YabPlot` component.                                                   |
| [`solid/`](solid/)   | `@yabplot/solid` — `createYabPlot` (accessors) + unstyled `YabPlot`.                                                   |
| [`vue/`](vue/)       | `@yabplot/vue` — `useYabPlot` composable + unstyled `YabPlot`.                                                         |
| [`svelte/`](svelte/) | `@yabplot/svelte` — `createYabPlot` (stores) + unstyled `YabPlot`.                                                     |

## Design

- **Headless bindings.** Every framework package is a thin adapter over the
  same lifecycle: lazy `import('@yabplot/core')` (keeps three.js out of the
  initial bundle), IntersectionObserver lazy-mount (browsers cap live WebGL
  contexts at ~16), `active` escape hatch, and dispose on unmount. Styling —
  skeletons, error UI, fit CSS — belongs to the consumer.
- **One render core.** `@yabplot/core` does all WebGL work in a single
  context with scissor viewports; `PlotHandle` exposes `update()`,
  `toPNG()` and `dispose()`.
- **Assets over HTTP.** Atlas binaries (~56 MB) and worker chunks are served
  statically and passed via `assets.baseUrl` — see `core/README.md`.

## Install

Release tarballs live on the [`latest` GitHub release](https://github.com/hieudoanm/brain.three.js/releases/tag/latest)
— see the repo [RELEASE.md](../../RELEASE.md) for URLs:

```json
{
  "dependencies": {
    "@yabplot/core": "https://github.com/hieudoanm/brain.three.js/releases/download/latest/yabplot-core-0.0.1.tgz"
  }
}
```

Add the matching binding package (`@yabplot/react`, `@yabplot/solid`,
`@yabplot/vue` or `@yabplot/svelte`) for your framework — each depends on
`@yabplot/core@0.0.1`, so install the tarballs from the same release.

## Quick start

```ts
import { plotCortical } from '@yabplot/core';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8 },
  cmap: 'coolwarm'
});
await handle.toPNG(); // PNG data URL incl. colorbar
handle.dispose();
```

Or with a framework binding:

```tsx
// React — same shape for Solid/Vue/Svelte
<YabPlot
  kind="cortical"
  options={{ atlas: 'schaefer100', data, cmap: 'coolwarm' }}
/>
```

Per-function examples for every binding live in the
[docs](https://hieudoanm.github.io/brain.three.js/docs/) under
_Plot functions → React / Solid / Vue / Svelte_.

## Development

```bash
pnpm --filter @yabplot/core typecheck && pnpm --filter @yabplot/core test
pnpm --filter @yabplot/{react,solid,vue,svelte} typecheck
pnpm --filter @yabplot/{core,react,solid,vue,svelte} build
```

Each package has its own `README.md` and `AGENTS.md`.
