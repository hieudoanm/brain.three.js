30 resources ship in `assets/` (~56 MB), indexed by `manifest.json`. Six heavy
tract atlases live in `assets-extra/` (~1.3 GB, fetched on demand — see
[Assets & atlases](/docs/guides/assets/)).

## Cortical parcellations

Used by `plotCortical` (`atlas`) and `plotConnectome` (`atlas: 'cortical'`).
Region lists via `getAtlasRegions(name, 'cortical')`.

| Atlas                          | Regions/hemisphere-ish | Notes                                 |
| ------------------------------ | ---------------------- | ------------------------------------- |
| `aparc`                        | ~70                    | Destrieux-style, default              |
| `aal3`                         | ~90                    | Automated Anatomical Labeling 3       |
| `brainnetome`                  | ~100                   | Brainnetome atlas                     |
| `schaefer100/200/300/400/1000` | 100–1000               | hierarchical functional parcellations |

## Surface meshes (`bmesh`)

Six surface types per hemisphere — `midthickness` (default), `inflated`, `pial`,
`swm` (surface WM), `very_inflated`, `white`. Used by every surface plot's
geometry and as the translucent context brain (`bmesh` option). `null` disables
the context.

## Labels

`nomedialwall` — medial-wall label masks, used by `projectVol2Surf`'s
`maskMedialWall` to NaN-out wall vertices.

## Subcortical atlases

Used by `plotSubcortical` (`atlas`) and `plotConnectome`
(`atlas: 'subcortical'`). Region lists via
`getAtlasRegions(name, 'subcortical')`.

| Atlas                           | Regions | Notes                                                 |
| ------------------------------- | ------- | ----------------------------------------------------- |
| `aseg`                          | 14      | FreeSurfer ASEG — thalamus, hippocampus, etc. Default |
| `aal3` / `aal3_nocer`           | ~20     | AAL3 subcortical (with/without cerebellum)            |
| `brainnetome_sc`                | ~10     | Brainnetome subcortical                               |
| `musus100`                      | 84      | MICCAI 2024 multi-atlas — finest granularity          |
| `musus100_dbn` / `musus100_tha` | subsets | brainstem / thalamus-focused subsets                  |
| `tian2020_s1`                   | ~16     | subcortical atlas                                     |

## Tract atlases

Used by `plotTracts` (`atlas`) and `projectVol2TractAtlas`.

| Atlas                       | Bundles          | Status          |
| --------------------------- | ---------------- | --------------- |
| `xtract_tiny`               | 37               | bundled         |
| `xtract_small/medium/large` | more streamlines | `assets-extra/` |
| `hcp1065_tiny/small/medium` | 1065 bundles     | `assets-extra/` |

Tract data per bundle: `points` (xyz streamlines), `offsets` (streamline
boundaries), `tangents` (orientation), `nStreamlines`, `nPoints`.

## Colormaps

All matplotlib colormap names work (`coolwarm`, `viridis`, `plasma`, `RdBu_r`,
`Greys`, …) — 256-entry LUTs bundled under `colormaps/`. `fetchLut(name)`
returns the raw table; `lut: 'auto'` in `plotVertexwise` generates distinct
categorical colours.

## Custom atlases

`packages/tools/convert/convert.py` converts your own data (surface meshes +
label files, subcortical VTK, tract `.trk`/`.tck`) into this binary format with
a manifest fragment. Serve the result as a custom `assets.baseUrl` — details in
the module `README.md`/`AUDIT.md`.

## Provenance

Every atlas's source, literature reference and licence status is documented in
`DATA_LICENSES.md` (shipped in the package). Upstream atlases are research data
— check their licences before redistribution.
