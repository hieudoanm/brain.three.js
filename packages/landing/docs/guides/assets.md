brain.three.js uses self-contained GLB atlas files rather than the old yabplot manifest plus binary-bin layout.

## brainthree20

`brainthree20.glb` contains:

- `Hemisphere_L` and `Hemisphere_R` meshes
- per-vertex integer region ids in the custom `_REGION` glTF attribute
- categorical region colors in `COLOR_0`
- region names, dense LUT colors, units, generator provenance, and anatomical-accuracy caveats in glTF `extras`

The glTF file itself uses metre-scale coordinates. Its metadata records `suggestedNeuroimagingScale: 1000`; the TypeScript and Python loaders convert to millimetre-scale neuroimaging coordinates for rendering/analysis.

## Serving the GLB

Runtime loading resolves `models/brainthree20.glb` below `assets.baseUrl`:

```
public/brain-assets/
└── models/
    └── brainthree20.glb
```

```ts
const assets = { baseUrl: '/brain-assets/' };
await plotCortical(el, { atlas: 'brainthree20', assets });
```

In the monorepo, `packages/models/atlases/brainthree20.glb` is the source artifact. `packages/libs/typescript/core/assets/models/brainthree20.glb` is the distributable copy used by the TypeScript package; refresh it with `pnpm --filter @brain.three.js/core sync:models` after regenerating the Blender model.

## Provenance and accuracy

brainthree20 is procedural and original to this project. It is useful for renderer development and visual demos, but it is not anatomically validated and must not be used for clinical or scientific anatomical claims.

The legacy converted yabplot atlases are archived separately in `drive/projects/yablot.js` and are not served or loaded by the active brain.three.js core.
