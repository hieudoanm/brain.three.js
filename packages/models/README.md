# brainthree models

Shared, independent brain models for the TypeScript and Python `brain.three.js`
libraries. This directory is intentionally Python-only: generation,
orchestration, distribution, and validation are Python scripts managed with uv.
There is no Node package or JavaScript build step here.

## `brainthree20`

`atlases/brainthree20.glb` is the first atlas original to this project rather
than converted from yabplot resources. The name means **brain.three.js + 20
macro-regions**: 10 regions in the left hemisphere and 10 mirrored regions in
the right hemisphere. It is not version 20.

The GLB contains:

- two closed, edge-manifold cortical hemisphere meshes (`Hemisphere_L`,
  `Hemisphere_R`)
- 20 bilateral macro-region labels in the custom per-vertex glTF attribute
  `_REGION`
- categorical region colors in `COLOR_0`
- atlas provenance, schema, classifier settings, mesh statistics, region counts,
  spatial bounds, units, and lookup tables in glTF `extras`

The GLB uses metre-scale glTF coordinates. Its metadata records
`suggestedNeuroimagingScale: 1000` for consumers that use millimetre-scale
neuroimaging coordinates. This is a stylized procedural macro-atlas for
visualization development, not a validated clinical or scientific anatomical
atlas.

The current procedural morphology combines asymmetric cortical shells, petalia,
16 named sulcal landmarks, ventral/medial sulcus localization, interfered
mesh-diffusion labyrinths, regionally oriented secondary waves, smooth sulcal
termination patches, and outward-rounded gyral crowns. The fold wavelength and
crown shape are tuned against the broad, lobulated morphology of the local
reference gyri. Macro-region territories use hemisphere-specific noise-warped
nearest-centre classification with reference-inspired vertex shares; small
disconnected label islands are reassigned so every semantic region remains one
connected patch.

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
macOS location or on `PATH`.

After a successful Blender export, `scripts/generate.py` automatically copies
every generated `atlases/*.glb` artifact to:

- `packages/libs/typescript/core/assets/models/`
- `packages/libs/python/src/brainthree/assets/models/`

Those copies are distributable artifacts. Do not edit them manually.

## Anatomical references

`references/` can contain local anatomical GLBs used as visual and quantitative
references. They are **not** required for generation or validation and are not
embedded in the distributed atlas. The current Visible Human/Allen reference
inventory contains hundreds of ontology-linked anatomical structures, including
separately modeled cortical gyri. To summarize the dimensions, ontology
coverage, and coarse macro-region vertex-share targets derived from those gyri:

```bash
cd packages/models
uv run python scripts/analyze_references.py
```

The reported shares are structure-mesh vertex shares, not direct measurements of
cortical surface area or volume. They are therefore used only as coarse
proportion targets when tuning the procedural macro-region classifier. The
reference cortical inventory spans approximately 72 mm in hemispheric width, 166
mm anterior-posterior, and 117 mm superior-inferior in source coordinates.

## Validate

```bash
cd packages/models
uv run python scripts/validate_models.py
```

From the repository root:

```bash
pnpm models:test
```

Validation is dependency-free and checks the GLB container, embedded metadata,
schema, LUT consistency, required attributes, metre-scale bounds, index safety,
unit normals, outward winding, closed edge-manifold topology, spherical Euler
characteristic, generator-reported freedom from non-adjacent mesh intersections,
triangle quality limits, per-hemisphere surface-area metadata and broad
morphometric bounds, anatomically plausible hemispheric dimensions, region-color
agreement, per-hemisphere label coverage, and connectedness of every region.

## Layout

- `atlases/brainthree20.glb` — generated source artifact; do not hand-edit
- `atlases/brainthree20-preview.png` — generated visual preview
- `scripts/create_brainthree20.py` — deterministic Blender Python mesh generator
- `scripts/generate.py` — Blender discovery, generation, and artifact copying
- `scripts/analyze_references.py` — optional reference inventory and proportion
  analysis
- `scripts/validate_models.py` — dependency-free structural/geometric validation
- `pyproject.toml`, `.python-version`, `uv.lock` — uv project configuration
