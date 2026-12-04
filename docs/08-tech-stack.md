# 08 — Tech Stack

## Allowed

- **Node 26 + pnpm 12 + Turborepo** — workspace with `packages/*`.
- **Next.js 16** (App Router, `output: "export"`), React 19.
- **three.js** — the only runtime 3D dependency; addons via
  `three/addons` (`GLTFLoader`).
- **Tailwind CSS v4 + DaisyUI 5** — custom `brainthree` themes.
- **Vitest** — unit tests; ESLint + `tsc --noEmit` gates.

## Forbidden

- No animation/scene-graph helper libraries (no gsap,
  `three-instanced-uniforms-mesh`, glslify) — shaders are inline template
  strings.
- No post-processing effects, external data fetching, or accounts.
- No server features or API routes — static export only.
- No additional typefaces beyond Inter + the mono stack.
