# AGENTS.md — packages/libs/typescript/svelte

`@brain.three.js/svelte` — Svelte bindings for `@brain.three.js/core` (sibling package). Headless by design: `createBrainPlot` owns the mount/lazy-load/dispose lifecycle and returns `svelte/store` stores; `BrainPlot` is a thin unstyled host — consumers bring their own skeleton/error UI via snippets.

## Commands

```bash
pnpm --filter @brain.three.js/svelte typecheck   # tsc only — .svelte not checked
pnpm --filter @brain.three.js/svelte build       # tsc declarations + vite/svelte build → dist/
```

## Conventions

- `svelte` is a peer dep (^5 — component uses runes); `@brain.three.js/core` is a workspace dep, imported **dynamically** inside `createBrainPlot` so it stays out of the initial bundle.
- `createBrainPlot` is plain TS (no runes) so tsc can emit declarations — reactivity goes through `svelte/store` stores, not `$state`.
- Options accept `MaybeStore<T>` (plain value or `Readable`); `prepare` and `onHandle` are function-typed plain values.
- The plot container must stay childless of rendered nodes — the core clears it with `innerHTML=''`.
- `.svelte` files have no tsc types; `src/svelte.d.ts` provides the `*.svelte` wildcard so `index.ts` can re-export `BrainPlot`. Prop types live in `src/brain-plot-props.ts` (`BrainPlotProps`).

## Validation

`pnpm typecheck` + `pnpm build` green.
