# AGENTS.md — packages/landing

Next.js 16 (App Router) static-export landing page + Tailwind CSS v4 + DaisyUI 5, deployed to GitHub Pages at `https://hieudoanm.github.io/brain.three.js/` (project site — `basePath: "/brain.three.js"`, `assetPrefix` likewise in production).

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

- `src/app/layout.tsx` — metadata, fonts, and the global `Navbar`/`Footer` (all content passed as props).
- `src/app/page.tsx` — home page: hero + live `BrainPlot` embeds + features.
- `src/app/gallery/` — `/gallery` card showcase linking to static detail routes for active brain workflows: whole anatomy, region data, subcortical anatomy, connectomes, and EEG/MEG/fMRI/fNIRS overlays. Entries are static deterministic configurations in `src/lib/demo-plots.ts`. `page.tsx` holds metadata only; `gallery-client.tsx` is the client component — required because entries carry `prepare` functions that can't cross the server→client boundary.
- `src/components/molecules/` — shared components (`Navbar`, `Hero`, `Features`, `CTA`, `Footer`, `SectionHead`, `Terminal`, `ThemeToggle`). These files are **byte-identical across all `hieudoanm/*/packages/landing` repos** (only the theme names in `ThemeToggle` differ per repo) — do not fork them; pass content via props instead. `BrainPlot` is repo-specific (wraps `@brain.three.js/react`/`@brain.three.js/core`).
- `src/lib/demo-plots.ts` — gallery entries (`GALLERY_PLOTS`): `kind` is `brain`; `options` are static deterministic anatomy/overlay configurations.
- `src/components/molecules/BrainPlot.tsx` — generic plot host: `kind` → dynamic `import('@brain.three.js/core')`, lazy-mounts via IntersectionObserver (WebGL context cap), merged `assets.baseUrl`, error state.
- `src/lib/site.ts` — `moduleAssetBase()` (`<basePath>/assets/`).
- `scripts/sync-assets.mjs` — copies exactly `packages/models/atlases/brain.glb` into `public/assets/models/` as part of `dev`/`build` (generated output is gitignored).
- `src/app/globals.css` — Tailwind v4 imports + the custom DaisyUI `brainthree` light/dark themes.
- `public/` — `favicon.*`, `logo.svg`, `og.*`, `robots.txt`, `llms.txt`, `humans.txt`, plus generated `assets/` (GLB module assets, synced).
- `docs/` — markdown documentation for the library, rendered by `src/app/docs/` (marked → HTML, `[[...slug]]` catch-all). Add a `.md` file and a `DOCS_NAV` entry in `src/app/docs/nav.ts` to publish a page; internal links are auto-prefixed with the production `basePath`.

## Conventions

- `brain.glb` is the only active atlas. Do not reintroduce `brainthree20`,
  `brainthree141`, `plotCortical`, or cortical-only gallery/docs entries.
- Overlay examples use anatomical RAS millimetres and must be labelled as
  illustrative unless they come from a real coregistered acquisition.
- Preserve the Human Reference Atlas CC-BY-4.0 attribution shown in the footer
  and linked documentation.
- Keep `output: "export"` in `next.config.ts` — the site must build to static HTML in `out/`; no server features or API routes.
- `basePath`/`assetPrefix` are `/brain.three.js` in production builds; `next/link` and metadata handle it automatically. Raw asset URLs must go through `moduleAssetBase()` (`src/lib/site.ts`) so they pick up the basePath.
- Themes are `data-theme="brainthree-light"`/`"brainthree-dark"` on `<html>`; the init script in `layout.tsx` must stay in sync with `ThemeToggle`'s storage key (`brainthree-theme`) and theme names.
- Fonts: Inter via `next/font`; mono stack for terminal/code only.
- Design follows the "AI unslop" rules: no filler badges, monospace only for code/commands, real-looking output in demos.
- Raster assets (`logo.png`, `og.png`, `favicon.ico`) are rendered from the SVG sources with `rsvg-convert`/`magick` — regenerate them when the SVGs change (`assets/svg-to-png.sh`, `assets/sync-assets.sh`).

## Validation

`pnpm run lint` + `pnpm run typecheck` + `pnpm run test` + `pnpm run build` (static export must produce `out/`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
