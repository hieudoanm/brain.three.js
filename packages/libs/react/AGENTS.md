# AGENTS.md — packages/libs/react

`@yabplot/react` — React bindings for `@yabplot/core` (sibling package).
Headless by design: `useYabPlot` owns the mount/lazy-load/dispose lifecycle;
`YabPlot` is a thin unstyled host — consumers bring their own skeleton/error UI
and fit CSS.

## Commands

```bash
pnpm --filter @yabplot/react typecheck
pnpm --filter @yabplot/react build      # tsc declarations + vite lib build → dist/
```

## Conventions

- `react`/`react-dom` are peer deps (>=18); `@yabplot/core` is a workspace dep,
  imported **dynamically** inside the hook so it stays out of the initial
  bundle.
- The plot container must stay childless of React nodes — the core clears it
  with `innerHTML=''`.
- `prepare` functions are plain async data builders; options are serialised
  (`JSON.stringify`) for effect deps — keep them plain data.

## Validation

`pnpm typecheck` + `pnpm build` green.
