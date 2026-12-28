# AGENTS.md — packages/libs/typescript/vue

`@brain.three.js/vue` — Vue bindings for `@brain.three.js/core` (sibling package). Headless by design: `useBrainPlot` owns the mount/lazy-load/dispose lifecycle; `BrainPlot` is a thin unstyled host (render function, no SFC) — consumers bring their own skeleton/error UI via slots.

## Commands

```bash
pnpm --filter @brain.three.js/vue typecheck
pnpm --filter @brain.three.js/vue build      # tsc declarations + vite lib build → dist/
```

## Conventions

- `vue` is a peer dep (>=3.5 — needs `onWatcherCleanup`); `@brain.three.js/core` is a workspace dep, imported **dynamically** inside the composable so it stays out of the initial bundle.
- Options may be refs/getters/plain (`MaybeRefOrGetter`, resolved via `toValue`); `prepare`/`onHandle` are function-typed plain values.
- The plot container must stay childless of rendered nodes — the core clears it with `innerHTML=''`.
- `BrainPlot` is authored with `defineComponent` + `h()` (no `@vitejs/plugin-vue`) — keep it that way unless SFC tooling is added.

## Validation

`pnpm typecheck` + `pnpm build` green.
