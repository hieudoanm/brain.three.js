# @brain.three.js/models

Shared, independent brain models for the TypeScript and Python `brain.three.js`
libraries.

## `brainthree20`

`atlases/brainthree20.glb` is the first atlas that is original to this project
rather than converted from yabplot resources. It is generated procedurally in
Blender and contains:

- two closed cortical hemisphere meshes (`Hemisphere_L`, `Hemisphere_R`)
- 20 bilateral macro-region labels in the custom per-vertex glTF attribute
  `_REGION`
- categorical region colors in `COLOR_0`
- atlas provenance, region names, colors, units, and lookup tables in glTF
  `extras`

The GLB uses metre-scale glTF coordinates. Its metadata records
`suggestedNeuroimagingScale: 1000` for consumers that use millimetre-scale
neuroimaging coordinates. This is a stylized procedural macro-atlas for
visualization development, not a validated clinical or scientific anatomical
atlas.

## Regenerate

```bash
pnpm --filter @brain.three.js/models generate
```

Set `BLENDER=/path/to/blender` when Blender is not installed in the default
macOS location or on `PATH`.

## Validate

```bash
pnpm --filter @brain.three.js/models test
```
