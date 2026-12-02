# 00 — Overview

Product vision and scope for `brain.three.js`.

- **What it is:** a TypeScript port of
  [teanijarv/yabplot](https://github.com/teanijarv/yabplot) — "yet another
  brain plot", the Python library for publication-quality 3D neuroimaging
  visualization (JOSS: doi.org/10.21105/joss.11157) — targeting the browser
  via three.js. Same atlases, same colormaps, same styling knobs, same
  figure layouts as the Python original.
- **Why it exists:** run yabplot-style figures anywhere JS runs — docs
  sites, web apps, Observable notebooks — without a Python backend. The
  Python original remains the reference implementation for publication
  figures.
- **Surfaces:**
  - `packages/lib` (`brain.three.js`) — the library: six plot functions,
    three volume-projection helpers, 30 bundled atlases, Web Workers for
    NIfTI/marching-cubes work.
  - `packages/landing` (`@brain/landing`) — Next.js 16 static-export site
    (`/gallery` live examples, `/docs` documentation), deployed to GitHub
    Pages.
  - `packages/archive` (`@brain/archive`) — frozen snapshot of the previous
    landing (particle brain, FlyWire explorer, Meta ports). Not deployed.
  - `packages/tools` — Python asset pipeline that regenerates the committed
    atlas binaries and test fixtures.
- **Scope boundary:** browser-only rendering — no Python runtime, no
  server. Heavy tract atlases (~1.3 GB) ship separately as `assets-extra/`,
  not in the npm payload.
