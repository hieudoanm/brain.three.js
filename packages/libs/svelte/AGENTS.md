# AGENTS.md — packages/libs/svelte

`@yabplot/svelte` — Svelte bindings for `@yabplot/core` (sibling package).
Headless by design: `createYabPlot` owns the mount/lazy-load/dispose lifecycle
and returns `svelte/store` stores; `YabPlot` is a thin unstyled host — consumers
bring their own skeleton/error UI via snippets.

## Commands

```bash
pnpm --filter @yabplot/svelte typecheck   # tsc only — .svelte not checked
pnpm --filter @yabplot/svelte build       # tsc declarations + vite/svelte build → dist/
```

## Conventions

- `svelte` is a peer dep (^5 — component uses runes); `@yabplot/core` is a
  workspace dep, imported **dynamically** inside `createYabPlot` so it stays out
  of the initial bundle.
- `createYabPlot` is plain TS (no runes) so tsc can emit declarations —
  reactivity goes through `svelte/store` stores, not `$state`.
- Options accept `MaybeStore<T>` (plain value or `Readable`); `prepare` and
  `onHandle` are function-typed plain values.
- The plot container must stay childless of rendered nodes — the core clears it
  with `innerHTML=''`.
- `.svelte` files have no tsc types; `src/svelte.d.ts` provides the `*.svelte`
  wildcard so `index.ts` can re-export `YabPlot`. Prop types live in
  `src/yab-plot-props.ts` (`YabPlotProps`).

## Validation

`pnpm typecheck` + `pnpm build` green.
