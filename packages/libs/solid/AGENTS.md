# AGENTS.md — packages/libs/solid

`@yabplot/solid` — Solid bindings for `@yabplot/core` (sibling package).
Headless by design: `createYabPlot` owns the mount/lazy-load/dispose lifecycle;
`YabPlot` is a thin unstyled host — consumers bring their own skeleton/error UI
and fit CSS.

## Commands

```bash
pnpm --filter @yabplot/solid typecheck
pnpm --filter @yabplot/solid build      # tsc declarations + vite lib build → dist/
```

## Conventions

- `solid-js` is a peer dep (>=1.9); `@yabplot/core` is a workspace dep, imported
  **dynamically** inside the hook so it stays out of the initial bundle.
- JSX is compiled by `vite-plugin-solid` (`jsx: preserve` +
  `jsxImportSource: solid-js` in tsconfig) — keep components JSX-light.
- The plot container must stay childless of JSX nodes — the core clears it with
  `innerHTML=''`.
- Options may be plain values or accessors (`MaybeAccessor`); `prepare` and
  `onHandle` are function-typed plain values (can't double as accessors).
  Options are serialised (`JSON.stringify`) for effect deps — keep them plain
  data.

## Validation

`pnpm typecheck` + `pnpm build` green.
