# brain.three.js

[![CI](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml/badge.svg)](https://github.com/hieudoanm/brain.three.js/actions/workflows/ci.yaml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Interactive 3D brain visualizations for the web, built with Three.js.

## Features

- **Particle brain** (`packages/landing`) — a real GLB brain mesh exploded
  into ~100k GPU-instanced particles with a custom GLSL vertex shader:
  pointer proximity swells and spins particles in a ripple, `uTime` drives an
  idle pulse. Inspired by
  [bytezpro/threejs-brain-animation](https://github.com/bytezpro/threejs-brain-animation)
  (MIT), rebuilt on modern three.js.

## Repository layout

```text
brain.three.js/
├── packages/
│   └── landing/        # @brain/landing — Next.js static site → GitHub Pages
├── assets/             # branding SVGs + svg-to-png/sync-assets scripts
├── docs/               # product spec
└── .github/workflows/  # CI: landing build + GitHub Pages deploy
```

## Getting started

```bash
pnpm install
pnpm --filter @brain/landing dev      # landing site on :3000
pnpm --filter @brain/landing build    # static export → out/
```

Site: <https://hieudoanm.github.io/brain.three.js/>

## Similar projects

- [bytezpro/threejs-brain-animation](https://github.com/bytezpro/threejs-brain-animation) — original React component (instanced uniforms mesh + glslify)
- [SahilK-027/Digital-Brain](https://github.com/SahilK-027/Digital-Brain) — particle neural-network scene, Vite + GLSL + post-processing
- [SalAkBuK/hive-mind](https://github.com/SalAkBuK/hive-mind) — 60k-particle brain scrollytelling
- [arapr123-star/ai-brain-3d](https://github.com/arapr123-star/ai-brain-3d) — single-file agent-ecosystem brain map
- [lorifranke/shader](https://github.com/lorifranke/shader) — noisy GLSL on a brain hemisphere mesh

## Validation

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Per-package conventions live in each package's `AGENTS.md`.

## License

[MIT](LICENSE)
