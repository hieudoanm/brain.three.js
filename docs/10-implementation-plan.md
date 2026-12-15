# 10 — Implementation Plan

## Delivered

- `packages/libs/core` (`@yabplot/core`) — full TypeScript port of yabplot:
  six plot functions,
  volume projection in workers, 30 bundled atlases, manifest-driven asset
  loading, `PlotHandle` contract, 35 parity tests.
- `packages/landing` — rebuilt around the library: hero tractogram,
  `/gallery` (11 live examples, dropdown tabs, PNG export, skeletons,
  caching), `/docs` (14-page documentation site).
- `packages/archive` — previous landing preserved, not deployed.
- `packages/tools` — Python converter + fixture generators extracted
  from the lib package.
- Branding refresh — `PiBrain` mark across logo/favicon/og assets.

## Next

- Heavy tract atlases (`assets-extra/`, ~1.3 GB) are gitignored — decide
  whether to publish them (release tarball / CDN) for consumers.
- `packages/libs/{react,solid,vue,svelte}` — framework bindings shipped
  alongside core.
- npm publishing story for `@yabplot/*` (currently workspace-only;
  release tarballs on the `latest` tag).
- Coverage expansion toward full Python parity — track remaining gaps in
  the port audit.
