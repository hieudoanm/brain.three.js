# 07 — UI/UX Design

- **Landing page** — shared molecules (Navbar/Hero/Features/CTA/Footer/
  SectionHead/Terminal/ThemeToggle) byte-identical across
  `hieudoanm/*/packages/landing`; content via props only. DaisyUI
  `brainthree-light`/`brainthree-dark` themes on `<html data-theme>`,
  persisted in `localStorage['brainthree-theme']`; mobile nav is a
  dropdown panel.
- **Hero** — live xtract tractogram (superior view only) in a card,
  `fit` mode: canvas scales to container width, no scrolling.
- **`/gallery`** — dropdown selector (optgroups per plot function) +
  one panel at a time; panels stay mounted (`hidden`) so loaded WebGL
  contexts are cached; skeleton overlay while preparing/rendering;
  per-panel PNG download button; plot area scrolls horizontally on
  narrow screens (`min-width` + `overflow-x-auto`).
- **`/docs`** — sidebar nav (desktop) + `<details>` nav (mobile),
  marked-rendered markdown with heading anchors, "On this page" TOC,
  prev/next pager; follows the site theme (no forced dark mode).
- **`BrainPlot`** — generic host: skeleton (`PiBrain` + "Rendering
  plot…") while `prepare`/render runs, error overlay on rejection,
  IntersectionObserver lazy-mount (browser caps ~16 WebGL contexts),
  `active` prop for instant mount on selected tabs.
- **Typography** — Inter via `next/font`; mono stack for code/commands.
- **Assets** — `logo.*`, `favicon.*`, `og.*` rendered from canonical
  SVGs in `assets/branding/svg/` (mark = `PiBrain` from `react-icons/pi`)
  via `svg-to-png.sh` + `sync-assets.sh`.
