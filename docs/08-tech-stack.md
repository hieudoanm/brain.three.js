# 08 — Tech Stack

## Allowed

- **Node 26 + pnpm 12 + Turborepo** — workspace with `packages/*`.
- **TypeScript (strict, ESM)** — library and app code.
- **three.js** — the only runtime 3D dependency; addons via
  `three/addons`.
- **Vite** — library bundling (`dist/yabplot.js` + worker chunks) and
  test runner (vitest).
- **Web Workers** — volume projection, sampling, marching-tetrahedra.
- **Next.js 16** (App Router, `output: "export"`), React 19 — landing.
- **Tailwind CSS v4 + DaisyUI 5** — `brainthree` themes; `marked` +
  `@tailwindcss/typography` for docs.
- **Python 3.12 + uv** — asset pipeline in `packages/tools` (outside the
  pnpm workspace).
- **Vitest, ESLint, Prettier, tsc --noEmit** — gates.

## Forbidden

- No UI framework or scene-graph helper libs inside `packages/libs/core`
  (three.js only).
- No server features or API routes in the landing — static export only.
- No hand-edited files under `packages/libs/core/assets/` or `*/png/` —
  regenerate via `packages/tools` / `assets/svg-to-png.sh`.
- No additional typefaces beyond Inter + the mono stack.
