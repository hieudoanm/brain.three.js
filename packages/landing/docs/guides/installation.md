## Package layout

`@brain.three.js/core` is a plain ESM library — no framework runtime, no CSS, no DOM assumptions beyond a container element.

```text
node_modules/@brain.three.js/core/
├── dist/index.js            # bundled ESM entry; three.js external
├── dist/index.d.ts          # TypeScript declarations
└── assets/models/brain.glb  # detailed multimodal brain atlas
```

## Bundlers

Any bundler that understands ESM works — Vite, webpack, Rollup, esbuild, Next.js, Astro. `three` is external, so the application should depend on it.

Bundlers do not automatically publish `brain.glb` from `node_modules`. Copy `node_modules/@brain.three.js/core/assets/models/brain.glb` into your application's static asset directory and pass its parent directory as `assets.baseUrl` (for example `/brain-assets/` when the file is served as `/brain-assets/models/brain.glb`).

```ts
// dynamic import keeps the renderer out of the initial bundle
const { plotBrain } = await import('@brain.three.js/core');
await plotBrain(container, {
  atlas: 'brain',
  assets: { baseUrl: '/brain-assets/' },
});
```

## Without a bundler

Serve `dist/index.js` and `assets/` from the same origin and import it directly:

```html
<script type="module">
  import { plotBrain } from '/vendor/index.js';
  const handle = await plotBrain(document.getElementById('brain'), {
    atlas: 'brain',
    assets: { baseUrl: '/vendor/assets/' },
  });
</script>
```

## Framework packages

Use `@brain.three.js/react`, `@brain.three.js/solid`, `@brain.three.js/vue`, or `@brain.three.js/svelte` when you want lifecycle-managed mounting. Each binding lazy-imports the core and disposes WebGL resources when unmounted.
