# brainthree models

Shared whole-brain models for the TypeScript and Python `brain.three.js`
libraries. This directory is intentionally Python-only: generation,
orchestration, distribution, reference verification, and validation are Python
scripts managed with uv. There is no Node package or JavaScript build step here.

## `brain.glb`

`atlases/brain.glb` is the single active atlas artifact. It is a detailed,
reference-derived multimodal whole-brain visualization atlas built from the male
and female Human Reference Atlas Allen brain GLBs. Corresponding structures are
topologically matched and sex-averaged, then exported as one GLB containing:

- 283 anatomical structure meshes — 141 bilateral structures in each hemisphere
  plus the midline optic chiasm
- one smooth ellipsoidal scalp visualization scaffold, `M_scalp_surface`
- constant per-structure integer labels in the custom `_REGION` vertex attribute
- categorical structure colors in `COLOR_0`
- ontology identifiers, centroids, anatomical bounds, mesh statistics, dense LUT
  colors, units, multimodal metadata, source hashes, license, attribution, and
  modification notes in glTF `extras`

Anatomical systems represented in the mesh inventory include cortical,
subcortical, thalamic, cerebellar, brainstem, white-matter tract, and
ventricular structures. The current export has approximately 329k vertices and
665k triangles including the scaffold.

The GLB uses metre-scale glTF coordinates. Its metadata records
`suggestedNeuroimagingScale: 1000`; TypeScript and Python loaders convert to
anatomical RAS millimetres (`x` right, `y` anterior, `z` superior) whose origin
is the atlas anatomical bounding-box midpoint rather than an MNI/scanner/AC-PC
origin. EEG, MEG, fMRI, fNIRS, and connectome overlays supplied by consumers use
that same coordinate frame.

## Source anatomy, attribution, and license

The input references are pinned, hash-verified copies of:

- Kristen Browne and Heidi Schlehlein. 2023. _3D Reference Organ for Brain,
  Female v1.3_. HuBMAP / Human Reference Atlas.
  <https://doi.org/10.48539/HBM425.NDKM.969>
- Kristen Browne and Heidi Schlehlein. 2023. _3D Reference Organ for Brain, Male
  v1.3_. HuBMAP / Human Reference Atlas.
  <https://doi.org/10.48539/HBM929.XKCL.339>

They are licensed under Creative Commons Attribution 4.0 International
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and are based on the
Allen Human Reference Atlas — 3D, 2020 (Ding et al. 2016,
<https://doi.org/10.1002/cne.24080>).

`brain.glb` is a modification of those sources: male/female structures are
sex-averaged, recentered, relabeled, recolored for categorical visualization,
cleaned of numerically zero-area source triangles, and supplemented with a scalp
visualization scaffold. Preserve the attribution embedded in the GLB and in
`packages/libs/typescript/core/DATA_LICENSES.md` when redistributing it.

The reference GLBs are tracked generation inputs, not runtime assets. Fetch or
repair them with:

```bash
cd packages/models
uv run python scripts/fetch_references.py
```

The fetcher verifies exact SHA-256 hashes before generation. `references/` is
intentionally input storage; `atlases/brain.glb` is the distributable output.

## uv environment

The project is pinned locally by `.python-version` and locked by `uv.lock`:

```bash
cd packages/models
uv sync --locked
```

## Regenerate

```bash
cd packages/models
uv run python scripts/generate.py
```

From the repository root, the convenience command is:

```bash
pnpm models:generate
```

Set `BLENDER=/path/to/blender` when Blender is not installed in the default
macOS location or on `PATH`. Blender is used only for preview rendering; GLB
construction itself is deterministic Python.

After successful validation, `scripts/generate.py` removes stale `*.glb` files
from the library asset directories and copies exactly one artifact, `brain.glb`,
to:

- `packages/libs/typescript/core/assets/models/`
- `packages/libs/python/src/brainthree/assets/models/`

Those copies are distributable artifacts. Do not edit them manually.

## Validate

```bash
cd packages/models
uv run python scripts/validate_models.py
```

From the repository root:

```bash
pnpm models:test
```

Validation is dependency-free and checks the GLB container, schema, version,
license/attribution metadata, multimodal support metadata, ontology coverage,
LUT consistency, structure/node consistency, required vertex attributes,
metre-scale bounds, anatomical centroids and bounds, label/color agreement, unit
normals, edge-manifold statistics, degenerate-triangle accounting, scaffold
geometry, total mesh statistics, and broad whole-brain dimensions.

## Inspect references

```bash
cd packages/models
uv run python scripts/analyze_references.py
```

The analyzer summarizes the reference GLB ontology coverage, dimensions, and
coarse cortical structure inventory. It is a development/audit tool; it is not
required after references have been fetched.

## Layout

- `atlases/brain.glb` — generated source artifact; do not hand-edit
- `atlases/brain-preview.png` — generated visual preview; do not hand-edit
- `scripts/create_brain.py` — deterministic reference-to-GLB atlas generator
- `scripts/fetch_references.py` — pinned, hash-verified reference downloader
- `scripts/generate.py` — generation, preview rendering, validation, and
  artifact distribution
- `scripts/render_brain_preview.py` — Blender visual preview renderer
- `scripts/analyze_references.py` — reference inventory/audit utility
- `scripts/validate_models.py` — dependency-free structural/geometric validation
- `pyproject.toml`, `.python-version`, `uv.lock` — uv project configuration
