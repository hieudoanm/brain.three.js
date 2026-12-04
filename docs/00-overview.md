# 00 — Overview

Product vision and scope for `brain.three.js`.

- **What it is:** a small open-source collection of Three.js brain
  visualizations plus a landing site that demonstrates them. The first —
  and currently only — effect is the particle brain.
- **Why it exists:** an interactive, dependency-light showcase of a real
  GLB brain mesh exploded into GPU-instanced particles with a custom GLSL
  vertex shader, inspired by
  [bytezpro/threejs-brain-animation](https://github.com/bytezpro/threejs-brain-animation)
  (MIT) and rebuilt on modern three.js.
- **Surfaces:** `packages/landing` (`@brain/landing`) — a Next.js 16
  static-export site deployed to GitHub Pages.
- **Scope boundary:** no npm package or build pipeline for the component
  yet — `BrainCanvas` lives inside the landing app until a second
  consumer appears. No post-processing, no external data fetching, no
  accounts.
