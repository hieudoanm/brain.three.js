# brain.three.js

[![CI](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml/badge.svg)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Interactive 3D brain visualizations for the web, built with Three.js, React 19, and Next.js 16.

**Live demo:** <https://hieudoanm.github.io/brain.three.js/>

## Table of Contents

- [Features](#features)
- [Architecture & Repository Layout](#architecture--repository-layout)
- [Quick Start](#quick-start)
- [Interactive Controls & Component Overview](#interactive-controls--component-overview)
- [Packages, Assets & Documentation](#packages-assets--documentation)
- [Development & Validation](#development--validation)
- [CI & Deployment](#ci--deployment)
- [Similar Projects](#similar-projects)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Real GLB brain geometry** — Loads `packages/landing/public/brain.glb` (67 KB) via `GLTFLoader` and uses area-weighted triangle surface sampling (`sampleSurface`) with barycentric coordinates so particles sit directly on cortical geometry.
- **Single-draw-call GPU instancing** — Renders `10k`, `100k` (default), or `1M` `IcosahedronGeometry` (detail `0`) particles in a single `InstancedMesh` draw call with per-instance `InstancedBufferAttribute`s (`aRotation`, `aSize`, `aColor`).
- **Custom inline GLSL shaders** — Drives pointer-proximity swelling/spin (`uPointer`, `uHover`) and ambient pulse (`uTime`) in a custom `ShaderMaterial` without `three-instanced-uniforms-mesh`, `glslify`, or `gsap`.
- **Translucent cranium overlay** — Encloses the particle cloud in a `SphereGeometry` mesh with a custom fresnel + latitude/longitude grid shader (`headMesh`), toggleable with the `H` key.
- **Pointer, keyboard, and UI controls** — Supports hover raycasting against the hidden source mesh, camera parallax, on-screen particle count/spin/pause controls, and canvas-scoped keyboard shortcuts.
- **Accessible motion & theming** — Honors `prefers-reduced-motion: reduce` (renders a single static frame with no `requestAnimationFrame` loop) and ships custom DaisyUI 5 themes (`brainthree-dark` default and `brainthree-light`).
- **Static export ready** — Builds to static HTML/assets in `packages/landing/out/` (`output: 'export'`) for GitHub Pages deployment.

## Architecture & Repository Layout

### Repository Layout

| Path                                                        | Purpose                                                                                                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/landing/`                                         | `@brain/landing` — Next.js 16 (App Router) static-export landing site deployed to GitHub Pages                                                        |
| `packages/landing/src/components/organisms/BrainCanvas.tsx` | Core Three.js WebGL client component (`BrainCanvas` / `BrainCanvasView`)                                                                              |
| `packages/landing/src/components/molecules/`                | Shared UI components (`Navbar`, `Hero`, `Features`, `CTA`, `Footer`, `SectionHead`, `Terminal`, `ThemeToggle`)                                        |
| `packages/landing/src/app/`                                 | App Router entrypoints (`layout.tsx`, `page.tsx`, `globals.css`, `sitemap.ts`, error/loading states)                                                  |
| `packages/landing/public/`                                  | Static assets served at site root (`brain.glb`, `logo.svg`, `favicon.ico`, `favicon.svg`, `og.png`, `og.svg`, `robots.txt`, `llms.txt`, `humans.txt`) |
| `assets/`                                                   | Canonical branding SVGs (`assets/branding/svg/`), generated PNGs (`assets/branding/png/`), and asset scripts (`svg-to-png.sh`, `sync-assets.sh`)      |
| `docs/`                                                     | Product specification (`00-overview.md` through `12-operations.md`)                                                                                   |
| `.github/workflows/ci.yaml`                                 | GitHub Actions CI build and GitHub Pages deployment workflow                                                                                          |
| `package.json`, `pnpm-workspace.yaml`, `turbo.json`         | Root pnpm workspace and Turborepo task configuration                                                                                                  |
| `.nvmrc`, `commitlint.config.mjs`, `.husky/`                | Pinned Node.js version (`26.14.0`) and Conventional Commits / Prettier git hooks                                                                      |

### Rendering Pipeline (`BrainCanvas`)

1. **Model loading** — `GLTFLoader` loads `BRAIN_MODEL_URL` (`/brain.glb` in development, `/brain.three.js/brain.glb` in production) and adds the source mesh to the `Scene` with `visible = false` for raycasting.
2. **Surface sampling** — `sampleSurface(geo, particleCount)` computes cumulative triangle areas and samples uniform points across the mesh surface for `10_000`, `100_000`, or `1_000_000` instances.
3. **Instanced particles** — Allocates `InstancedMesh` with `IcosahedronGeometry(0.002, 0)` and per-instance attributes (`aRotation`, `aSize`, `aColor` chosen from the 4-color `PALETTE`: `0x7c3aed`, `0x22d3ee`, `0xa78bfa`, `0xf472b6`).
4. **Cranium sphere** — Computes `boundingSphere` on the source geometry and builds a `SphereGeometry(bounds.radius * 1.04, 96, 64)` translated to `bounds.center` with `HEAD_VERTEX_SHADER` / `HEAD_FRAGMENT_SHADER` (`transparent: true`, `depthWrite: false`, `renderOrder: 2`).
5. **Interaction loop** — `Raycaster` converts pointer hits on the hidden `brainMesh` into `points` local space (`worldToLocal`) for `uPointer` and eases `uHover` and camera parallax. Switching particle count remounts `BrainCanvasView` via `key={particleCount}`.

Inspired by [bytezpro/threejs-brain-animation](https://github.com/bytezpro/threejs-brain-animation) (MIT), rebuilt on modern `three` (`0.187.0`).

## Quick Start

### Prerequisites

- **Node.js**: `26.14.0` (see `.nvmrc` and `engines.node` in `package.json`)
- **pnpm**: `12.26.0` (see `packageManager` in `package.json`)

### Install & Run Locally

```bash
pnpm install
pnpm --filter @brain/landing dev      # or: pnpm landing:dev (Next.js dev server on :3000)
```

### Static Production Build

```bash
pnpm --filter @brain/landing build    # or: pnpm landing:build (static export → packages/landing/out/)
```

> **Note:** `packages/landing/next.config.ts` sets `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`, and applies `basePath: '/brain.three.js'` and `assetPrefix: '/brain.three.js'` when `NODE_ENV === 'production'`.

## Interactive Controls & Component Overview

### `BrainCanvas` Component

`BrainCanvas` (`packages/landing/src/components/organisms/BrainCanvas.tsx`) is a `'use client'` React component accepting a single optional prop:

| Prop        | Type     | Default     | Description                                                |
| ----------- | -------- | ----------- | ---------------------------------------------------------- |
| `className` | `string` | `undefined` | Optional CSS classes applied to the canvas wrapper `<div>` |

### On-Screen & Input Controls

| Input                         | Action                                                  | Scope / Notes                                    |
| ----------------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| Pointer move / down           | Ripples & swells nearby particles, tilts camera         | Raycasts against the hidden `brainMesh`          |
| `10k` / `100k` / `1M` buttons | Changes particle count                                  | Remounts `BrainCanvasView` and resamples surface |
| `⟲` / `⟳` buttons             | Rotates yaw by ±15° (`Math.PI / 12`)                    | Works whether spin is playing or paused          |
| `⏸` / `▶` button              | Pauses or resumes auto-spin & shader pulse              | Also toggled by `Space`                          |
| `ArrowLeft` / `ArrowRight`    | Orbits yaw (`2.0` rad/s)                                | Active while pointer is over the canvas          |
| `ArrowUp` / `ArrowDown`       | Tilts pitch (`1.4` rad/s, clamped to `[-1.2, 1.2]` rad) | Active while pointer is over the canvas          |
| `Space`                       | Toggles spin & `uTime` animation                        | Active while pointer is over the canvas          |
| `H` / `h`                     | Toggles translucent cranium sphere (`headMesh`)         | Active while pointer is over the canvas          |

## Packages, Assets & Documentation

### `@brain/landing` (`packages/landing`)

- **Framework & Styling**: Next.js `16.5.1` (Turbopack), React `19.3.1`, TypeScript `6.0.3`, Tailwind CSS `4.3.5`, DaisyUI `5.8.3`, `react-icons` `5.7.0`, Three.js `0.187.0`.
- **Routes**:
  - `/` (`src/app/page.tsx`) — Hero with live `BrainCanvas`, features grid, how-it-works cards, open-source credits, and CTA.
  - `/sitemap.xml` (`src/app/sitemap.ts`) — Generated static sitemap for `https://hieudoanm.github.io/brain.three.js/`.
- **Themes**: Defined in `packages/landing/src/app/globals.css` as `brainthree-dark` (default) and `brainthree-light`, persisted via `localStorage` key `brainthree-theme` in `layout.tsx` and `ThemeToggle.tsx`.

### Branding Assets (`assets/`)

Canonical branding SVGs live in `assets/branding/svg/` (`logo.svg`, `favicon.svg`, `square.svg`, `og.svg`) with rendered PNGs in `assets/branding/png/`. Two helper scripts manage conversions (see [`assets/README.md`](assets/README.md)):

```bash
assets/svg-to-png.sh     # renders assets/**/svg/*.svg -> assets/**/png/*.png (requires rsvg-convert)
assets/sync-assets.sh    # syncs logo.svg, renders 1200x630 og.png, and builds favicon.ico (requires rsvg-convert + magick)
```

### Product Specification (`docs/`)

The `docs/` directory contains the full normative specification (`docs/00-overview.md` through `docs/12-operations.md`), indexed in [`docs/README.md`](docs/README.md).

## Development & Validation

### Root Workspace Scripts (`turbo.json`)

| Command              | Description                                                                       |
| -------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev`           | Run `turbo run dev` across packages                                               |
| `pnpm build`         | Run `turbo run build` (outputs to `out/`, `dist/`, `build/`)                      |
| `pnpm typecheck`     | Run `turbo run typecheck` (`tsc --noEmit`)                                        |
| `pnpm lint`          | Run `turbo run lint` (`eslint .`)                                                 |
| `pnpm lint:fix`      | Run `turbo run lint:fix`                                                          |
| `pnpm test`          | Run `turbo run test` (`vitest run`)                                               |
| `pnpm test:coverage` | Run `turbo run test:coverage`                                                     |
| `pnpm format`        | Run `turbo run format` (`prettier --write .`)                                     |
| `pnpm format:check`  | Run `turbo run format:check`                                                      |
| `pnpm landing:dev`   | Run `@brain/landing` dev server on port `3000` (clears port via `kill-port 3000`) |
| `pnpm landing:build` | Clean `.next` and `out` via `rimraf` and build static export for `@brain/landing` |

Full validation command:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

### Git Hooks & Conventions

- **Pre-commit** (`.husky/pre-commit`): Runs `pnpm exec lint-staged` to format staged files with Prettier (`prettier-plugin-tailwindcss`).
- **Commit messages** (`.husky/commit-msg`): Runs `pnpm exec commitlint --edit "$1"` enforcing Conventional Commits (`@commitlint/config-conventional`, max header length `100`, lowercase subject).
- **Package agent guidance**: Per-package conventions live in [`AGENTS.md`](AGENTS.md), [`packages/landing/AGENTS.md`](packages/landing/AGENTS.md), and [`assets/AGENTS.md`](assets/AGENTS.md).

## CI & Deployment

[`.github/workflows/ci.yaml`](.github/workflows/ci.yaml) runs on pushes and pull requests to `master` (plus `workflow_dispatch`):

1. **`landing-build`** (`ubuntu-latest`): Sets up `pnpm@12.26.0` and Node.js from `.nvmrc`, installs dependencies with `pnpm install --frozen-lockfile`, runs `typecheck`, `lint`, `test`, and `build` in `packages/landing`, and uploads `packages/landing/out` as a GitHub Pages artifact on `master`.
2. **`landing-deploy`** (`ubuntu-latest`): Deploys the artifact to GitHub Pages on pushes to `master`.

## Similar Projects

- [bytezpro/threejs-brain-animation](https://github.com/bytezpro/threejs-brain-animation) — original React component (instanced uniforms mesh + glslify)
- [SahilK-027/Digital-Brain](https://github.com/SahilK-027/Digital-Brain) — particle neural-network scene, Vite + GLSL + post-processing
- [SalAkBuK/hive-mind](https://github.com/SalAkBuK/hive-mind) — 60k-particle brain scrollytelling
- [arapr123-star/ai-brain-3d](https://github.com/arapr123-star/ai-brain-3d) — single-file agent-ecosystem brain map
- [lorifranke/shader](https://github.com/lorifranke/shader) — noisy GLSL on a brain hemisphere mesh

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup, commit conventions, and browser verification notes when modifying `BrainCanvas.tsx`. Before committing, run:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## License

[MIT](LICENSE) — Copyright (c) 2026 Hieu Doan
