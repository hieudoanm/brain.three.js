## Package layout

`@brain.three.js/core` is a plain ESM library — no framework runtime, no CSS, no DOM assumptions beyond a container element.

```
node_modules/@brain.three.js/core/
├── dist/index.js                  # bundled ESM entry; three.js external
├── dist/index.d.ts                # TypeScript declarations
└── assets/models/brainthree20.glb # embedded-mesh cortical atlas
```

## Bundlers

Any bundler that understands ESM works — Vite, webpack, Rollup, esbuild, Next.js, Astro. `three` is external, so the application should depend on it.

```ts
// dynamic import keeps the renderer out of the initial bundle
const { plotCortical } = await import('@brain.three.js/core');
```

## Without a bundler

Serve `dist/index.js` and `assets/` from the same origin and import it directly:

```html
<script type="module">
  import { plotCortical } from '/vendor/index.js';
  const handle = await plotCortical(document.getElementById('brain'), {
    atlas: 'brainthree20',
    assets: { baseUrl: '/vendor/assets/' },
  });
</script>
```

## TypeScript

Types ship in `dist/index.d.ts` — `import type { CorticalOptions, PlotHandle }` works out of the box.

## Framework bindings

The bindings are thin lifecycle wrappers around the same core function:

- `@brain.three.js/react` — `useBrainPlot` + `BrainPlot`
- `@brain.three.js/solid` — `createBrainPlot` + `BrainPlot`
- `@brain.three.js/vue` — `useBrainPlot` + `BrainPlot`
- `@brain.three.js/svelte` — `createBrainPlot` + `BrainPlot`

They lazy-import the core, wait for visibility by default, and leave all visual styling to the consumer.
