# 03 — User Stories

## Library consumers

- **US-1** As a JS developer, I want `plotCortical(el, { atlas: 'schaefer100',
data })` to render the same figure the Python `yabplot.plot_cortical`
  would, so I can embed publication-style brain figures in web apps
  without a backend.
- **US-2** As a researcher, I want to pass partial dicts keyed by region
  name so I don't have to reorder arrays to match atlas ordering.
- **US-3** As a JS developer, I want `handle.update({ data })` to
  re-render in place so interactive dashboards don't rebuild the scene.
- **US-4** As a JS developer, I want `await handle.toPNG()` so I can save
  figures exactly like the Python `savefig`.
- **US-5** As a web-app author, I want volume projection
  (`projectVol2Surf`, `projectVol2Tract`) to run in workers so the UI
  thread stays responsive on large NIfTI files.

## Site visitors

- **US-6** As a visitor, I want the gallery to show every plot function
  live so I can judge the library before installing it.
- **US-7** As a visitor, I want switching gallery tabs to feel instant
  after first load (cached WebGL contexts) and to see a skeleton while a
  plot renders.
- **US-8** As a visitor, I want to download any gallery figure as a PNG.
- **US-9** As a visitor on mobile, I want plots to fit or scroll inside
  their container instead of breaking the page layout.
- **US-10** As a reader, I want `/docs` to document install, assets,
  volumes, every plot function, and the full API — with code examples.
