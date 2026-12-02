# brain.three.js

Interactive 3D brain visualizations built with Three.js.

The centerpiece is **`brain.three.js`** — a TypeScript port of
[teanijarv/yabplot](https://github.com/teanijarv/yabplot) that renders
publication-quality brain figures in the browser: cortical parcellations,
vertex-wise maps, subcortical structures, connectome diagrams, tractograms,
and voxelwise volumes — with orthographic multi-view layouts, colormaps,
contours, outlines, and nine render styles.

**Live demo:** <https://hieudoanm.github.io/brain.three.js/>

## Packages

| Path                | Package          | Purpose                                                                                                                                |
| ------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/lib/`     | `brain.three.js` | Core visualization library — the yabplot.js port (three.js, Web Workers for volumes).                                                  |
| `packages/landing/` | `@brain/landing` | Next.js 16 static-export site showcasing the module (`/gallery`, `/docs`). Deployed to GitHub Pages.                                   |
| `packages/archive/` | `@brain/archive` | Frozen snapshot of the previous landing demo (BrainCanvas particle brain, FlyWire neuron explorer, Meta three.js ports). Not deployed. |
| `packages/tools/`   | —                | Asset pipeline for the lib (Python: `convert/` regenerates atlas bins, `reference/` generates test fixtures).                          |
| `packages/data/`    | —                | FlyWire connectome pipeline for the archive demo (Python: fetch + process).                                                            |

## Quick start

```bash
pnpm install
pnpm --filter @brain/landing dev     # site on :3000
```

Using the library:

```ts
import { plotCortical } from 'brain.three.js';

const handle = await plotCortical(document.getElementById('brain')!, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8 },
  cmap: 'coolwarm'
});
const png = await handle.toPNG(); // PNG data URL incl. colorbar
handle.dispose();
```

See `packages/lib/README.md` for the full API (`plotVertexwise`,
`plotSubcortical`, `plotTracts`, `plotConnectome`, `plotVoxelwise`,
`projectVol2Surf`, `projectVol2Tract*`, `getAtlasRegions`, …) and
`packages/lib/AUDIT.md` for the Python→TypeScript feature mapping.

## Repository layout

- `assets/` — branding SVG sources + raster generation scripts.
- `docs/` — product spec.
- `.github/workflows/ci.yaml` — CI: typecheck/lint/test/build + GitHub Pages deploy.

## Development

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Conventions: pnpm workspace + Turborepo, Conventional Commits (Husky +
commitlint), Node `26.15.0`, pnpm `12.29.0`.

## License

MIT — see [LICENSE](LICENSE). Atlas/mesh provenance and upstream licenses are
documented in `packages/lib/DATA_LICENSES.md`.
