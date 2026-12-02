Every plot loads atlas data — surface meshes, region labels, colormaps — as binary files fetched over HTTP. This page covers where they live, how to point the library at them, and how to convert your own.

## What's bundled

The package ships `assets/` (~56 MB):

| Category      | Contents                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| `cortical`    | 8 parcellation atlases: `aparc`, `aal3`, `brainnetome`, `schaefer100/200/300/400/1000`                               |
| `bmeshes`     | 6 surface types per hemisphere: `midthickness` (default), `inflated`, `pial`, `swm`, `very_inflated`, `white`        |
| `labels`      | `nomedialwall` — medial-wall masks for vertex-wise data                                                              |
| `subcortical` | 8 atlases: `aseg`, `aal3`, `aal3_nocer`, `brainnetome_sc`, `musus100`, `musus100_dbn`, `musus100_tha`, `tian2020_s1` |
| `tracts`      | `xtract_tiny` (~23 MB, the default tract atlas)                                                                      |
| `colormaps`   | matplotlib-compatible LUT tables                                                                                     |

Full provenance and licenses: `DATA_LICENSES.md` in the package.

## The manifest

`assets/manifest.json` is the index — it lists every atlas with its region names, file paths and shapes. The library fetches it once and caches it.

## Pointing at your own host

By default the library resolves assets relative to the module file. When that doesn't work — a bundler that rewrites `import.meta.url`, a CDN, a site deployed under a `basePath` — pass `assets.baseUrl`:

```ts
const assets = { baseUrl: 'https://cdn.example.com/brain/' };

plotCortical(el, { atlas: 'schaefer200', data, assets });
const regions = await getAtlasRegions('aseg', 'subcortical', assets);
```

`baseUrl` is the directory that **contains `manifest.json`** — the `bin/…` paths inside the manifest resolve against it.

## Heavy tract atlases (not bundled)

Six large tract atlases — `xtract_{small,medium,large}` and `hcp1065_{tiny,small,medium}` (~1.3 GB total) — are **excluded from the npm package**. Their manifest entries are flagged `bundled: false` and their paths resolve to a sibling `assets-extra/` directory:

```
your-host/
├── assets/          # manifest.json + bin/  (bundled)
└── assets-extra/    # bin/…                  (heavy tracts)
```

If a plot requests one of these atlases and the files are missing you'll get a descriptive error telling you to fetch them. In the source repo, `node scripts/fetch-assets.mjs` regenerates `assets-extra/` (hash-verified against the upstream registry).

## Custom atlases

`packages/tools/convert/convert.py` (Python, in the repo) converts your own surface/label/tract data into the same binary format. It emits a manifest fragment you can merge into a custom `assets/` tree and serve via `assets.baseUrl` — see `AUDIT.md`/`README.md` in the module for the converter flags.

## Region names are data keys

For `data` arguments, keys are **exact atlas region names** — fetch them with `getAtlasRegions`:

```ts
const names = await getAtlasRegions('aparc', 'cortical', assets);
// ['bankssts','caudalanteriorcingulate', …]

// array data must be in the same order
const values = names.map((_, i) => Math.sin(i));
plotCortical(el, { atlas: 'aparc', data: values, assets });
```

Unknown names in a dict are ignored with a warning; missing regions render as `nanColor`.
