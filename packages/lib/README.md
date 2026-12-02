# brain.three.js

Publication-quality 3D brain visualizations for the web. TypeScript port of
[teanijarv/yabplot](https://github.com/teanijarv/yabplot), rendered with
three.js. MIT licensed.

## Install

```bash
pnpm add brain.three.js three   # workspace: "brain.three.js": "workspace:*"
```

`three` is a peer-style dependency (declared as a regular dependency). Assets
(atlases, meshes, colormaps) ship inside the package under `assets/` and are
served via the `./assets/*` export. Heavy tract atlases live in the sibling
`assets-extra/` directory — see "Assets & heavy atlases" below.

## Quick start

```ts
import { plotCortical, getAtlasRegions } from 'brain.three.js';

const el = document.getElementById('brain')!;

// categorical atlas view — every region gets its LUT colour
const handle = await plotCortical(el, { atlas: 'aparc' });

// continuous data keyed by region name (partial dicts are fine)
const handle2 = await plotCortical(el, {
  atlas: 'schaefer100',
  data: { '7Networks_LH_Cont_1': 0.8, '7Networks_LH_Cont_2': -0.4 },
  cmap: 'coolwarm',
  vminmax: [-1, 1],
});

handle.update({ data: newData }); // re-render with new data
const png = await handle.toPNG(); // PNG data URL (canvas + colour bar)
handle.dispose();
```

## Plot functions

| Function                    | Mirrors Python     | Notes                                                                                                                         |
| --------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `plotCortical(el, opts)`    | `plot_cortical`    | Cortical parcellations: `aparc`, `aal3`, `brainnetome`, `schaefer100–1000`. Views, layouts, all 9 styles, contours, outlines. |
| `plotVertexwise(el, opts)`  | `plot_vertexwise`  | Per-vertex data on a supplied surface or standard bmesh.                                                                      |
| `plotSubcortical(el, opts)` | `plot_subcortical` | `aseg`, `aal3`, `musus100`, `tian2020_s1`, … incl. `plotRegionsSeparately` → PNG dataURLs.                                    |
| `plotConnectome(el, opts)`  | `plot_connectome`  | Node-link diagrams from connectivity matrices.                                                                                |
| `plotTracts(el, opts)`      | `plot_tracts`      | `xtract_*`, `hcp1065_*` atlases; per-tract scalars or per-point arrays.                                                       |
| `plotVoxelwise(el, opts)`   | `plot_voxelwise`   | NIfTI → marching-tetrahedra isosurfaces in a Web Worker.                                                                      |

Every plot returns a `PlotHandle` with `update()`, `toPNG()` and `dispose()`.

## Data & projection helpers

```ts
import {
  getAvailableResources,
  getAtlasRegions,
  projectVol2Surf,
  projectVol2Tract,
  projectVol2TractAtlas,
  parseNifti,
  loadTractAtlas,
} from 'brain.three.js';
```

- `projectVol2Surf(nii, { bmesh, maskMedialWall, interpolation })` — sample a
  volume at bmesh vertices → `{ lh, rh }` for `plotVertexwise`.
- `projectVol2TractAtlas(nii, atlas)` — sample a volume along every tract → name
  → values dict for `plotTracts`.
- `parseNifti(buf)` — `.nii` / `.nii.gz` in the browser (affine,
  scl_slope/inter).

NIfTI input accepts `ArrayBuffer`, `Uint8Array`, `Blob`, or a URL string.

## Volumes & workers

Volume sampling (`sampleVolumeAtPoints`), tract projection, and voxelwise
extraction run in Web Workers (`vol.worker`, `voxel.worker`). The prebuilt
worker chunks live in `dist/assets/`; at runtime their file names are resolved
against your `assets.baseUrl`, so **serve the worker chunks alongside the data
assets** (e.g. copy `dist/assets/*.worker-*.js` into the same directory as
`manifest.json`). Deployments under a `basePath` work as long as `baseUrl`
includes it — the module never assumes a domain root.

## Assets & heavy atlases

Core assets (all cortical/subcortical atlases, all bmeshes, `xtract_tiny`,
colormaps — ~63 MB) ship inside the package. Six large tract atlases
(`xtract_{small,medium,large}`, `hcp1065_{tiny,small,medium}` — ~1.3 GB) are
**not** bundled; their manifest entries are flagged `bundled: false` and resolve
to a sibling `assets-extra/` directory.

To enable them in the repo:

```bash
node scripts/fetch-assets.mjs           # regenerate via ../tools/convert (uv)
# or, if a release tarball is published:
YABPLOT_EXTRA_ASSETS_URL=<url> node scripts/fetch-assets.mjs
```

For npm consumers, host `assets-extra/` next to `assets/` on your own CDN and
pass `{ assets: { baseUrl } }` pointing at the `assets/` root — heavy paths
(`../assets-extra/bin/…`) resolve as its sibling automatically.

## Custom assets

Atlases not bundled can be converted with `../tools/convert/convert.py` (Python,
in this repo) — it accepts
`--custom-cortical/--custom-subcortical/ --custom-tracts` folders and emits the
same binary format. Point the library at a custom asset root:

```ts
const handle = await plotCortical(el, {
  atlas: 'custom',
  assets: { baseUrl: '/path/to/assets' },
});
```

## Development

```bash
pnpm install        # workspace root
pnpm --filter brain.three.js build  # tsc declarations + vite lib build → dist/
pnpm --filter brain.three.js test   # vitest unit tests
```

See `AUDIT.md` for the Python→TypeScript feature mapping and known differences,
and `DATA_LICENSES.md` for atlas provenance.
