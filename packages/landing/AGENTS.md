# AGENTS.md — packages/landing

Next.js 16 (App Router) static-export landing page + Tailwind CSS v4 + DaisyUI
5, deployed to GitHub Pages at `https://hieudoanm.github.io/brain.three.js/`
(project site — `basePath: "/brain.three.js"`, `assetPrefix` likewise in
production).

## Commands

```bash
pnpm install
pnpm run dev      # dev server (basePath applies)
pnpm run build    # static export → out/ (uploaded to Pages by CI)
pnpm run lint
pnpm run typecheck
pnpm run test     # vitest
```

## Structure

- `src/app/layout.tsx` — metadata, fonts, and the global `Navbar`/`Footer` (all
  content passed as props).
- `src/app/page.tsx` — page content as data passed to the shared components.
- `src/components/molecules/` — shared components (`Navbar`, `Hero`, `Features`,
  `CTA`, `Footer`, `SectionHead`, `Terminal`, `ThemeToggle`). These files are
  **byte-identical across all `hieudoanm/*/packages/landing` repos** (only the
  theme names in `ThemeToggle` differ per repo) — do not fork them; pass content
  via props instead.
- `src/components/organisms/BrainCanvas.tsx` — the Three.js brain (client
  component; see "The brain" below).
- `src/app/globals.css` — Tailwind v4 imports + the custom DaisyUI `brainthree`
  light/dark themes.
- `public/` — `favicon.ico`, `favicon.svg`, `logo.*`, `og.png`/`og.svg`,
  `brain.glb`, `robots.txt`, `llms.txt`, `humans.txt`, served under
  `/brain.three.js/` in production.

## The brain (`BrainCanvas`)

- Loads `/brain.glb` via `GLTFLoader` (three/addons), hides the source mesh, and
  renders one `InstancedMesh` of `IcosahedronGeometry` (detail 0) particles —
  one draw call. Positions come from `sampleSurface()`, an area-weighted
  triangle sampler (the GLB has too few vertices for 10k+ points).
- Per-instance data lives in `InstancedBufferAttribute`s on the particle
  geometry: `aRotation`, `aSize`, `aColor`. Uniforms: `uPointer`, `uHover`,
  `uTime`.
- The control pill offers particle counts of 10k / 100k / 1M
  (`PARTICLE_COUNTS`); `BrainCanvas` holds the count in state and remounts
  `BrainCanvasView` via `key={particleCount}`, so switching counts rebuilds the
  whole WebGL scene (resamples the surface, reallocates attributes).
- Pointer tracking uses `Raycaster` against the hidden brain mesh; `uPointer` is
  the hit point in `points` local space (the mesh rotates, so `worldToLocal`
  matters).
- Keyboard controls are scoped to `hot` (pointer over the canvas): arrow keys
  orbit the brain (`userYaw`/`userPitch`, pitch clamped ±1.2 rad), Space
  toggles the RAF loop (`playing`), and `H` toggles the head sphere
  (`headOn`/`headMesh.visible`). When stopped, `frame()` still runs once per
  key/pointer event so manual rotation and hover stay responsive; `spin` only
  advances while `playing`, freezing `uTime` and the shader pulse. The hidden
  raycast mesh and head sphere mirror the particle rotation each frame.
- The "head" is a `SphereGeometry` (radius = GLB `boundingSphere.radius * 1.04`,
  center baked into geometry via `translate`) with a fresnel + lat/long grid
  `ShaderMaterial` — `transparent`, `depthWrite: false`, `renderOrder: 2` so it
  draws as a glass shell over the particles.
- No `three-instanced-uniforms-mesh`, no glslify, no gsap — shaders are inline
  template strings. Keep it that way unless a second effect needs sharing.
- Respects `prefers-reduced-motion` (renders one static frame, no RAF loop).
- Model URL is the `BRAIN_MODEL_URL` constant at the top of the file.

## Conventions

- Keep `output: "export"` in `next.config.ts` — the site must build to static
  HTML in `out/`; no server features or API routes.
- `basePath`/`assetPrefix` are `/brain.three.js` in production builds;
  `next/link` and metadata handle it automatically, raw asset paths must include
  it (see the `LOGO`/`BRAIN_MODEL_URL` constants).
- Theme is light/dark via `data-theme="brainthree"`/`"brainthree-dark"` on
  `<html>`; the init script in `layout.tsx` must stay in sync with
  `ThemeToggle`'s storage key (`brainthree-theme`) and theme names.
- Fonts: Inter via `next/font`; mono stack for terminal/code only.
- Design follows the "AI unslop" rules: no filler badges, monospace only for
  code/commands, real-looking output in demos.
- Raster assets (`logo.png`, `og.png`, `favicon.ico`) are rendered from the SVG
  sources with `rsvg-convert`/`magick` — regenerate them when the SVGs change
  (`assets/svg-to-png.sh`, `assets/sync-assets.sh`).

## Validation

`pnpm run lint` + `pnpm run typecheck` + `pnpm run test` + `pnpm run build`
(static export must produce `out/`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
