brain.three.js uses one self-contained GLB atlas file rather than a manifest plus external binary label files.

## brain.glb

`brain.glb` contains:

- 283 anatomical structure meshes: cortical gyri, subcortical nuclei, thalamus, white-matter structures, ventricles, cerebellum, brainstem, and the optic chiasm
- one smooth scalp visualization scaffold for EEG/fNIRS-style overlays
- per-vertex integer structure ids in the custom `_REGION` glTF attribute
- categorical colors in `COLOR_0`
- region names, ontology identifiers, centroids, bounds, mesh statistics, dense LUT colors, units, provenance, and accuracy caveats in glTF `extras`
- multimodal metadata describing the coordinate frame and required user-supplied EEG/MEG/fMRI/fNIRS/connectome data

The glTF file uses metre-scale coordinates. Its metadata records `suggestedNeuroimagingScale: 1000`; the TypeScript and Python loaders convert positions to anatomical RAS millimetres for rendering and analysis.

## Serving the GLB

Runtime loading resolves `models/brain.glb` below `assets.baseUrl`:

```text
public/brain-assets/
└── models/
    └── brain.glb
```

```ts
const assets = { baseUrl: '/brain-assets/' };
await plotBrain(el, { atlas: 'brain', assets });
```

In the monorepo, `packages/models/atlases/brain.glb` is the source artifact. `packages/libs/typescript/core/assets/models/brain.glb` and `packages/libs/python/src/brainthree/assets/models/brain.glb` are distributable copies written automatically when the model is regenerated.

## Multimodal data is user-supplied

The atlas deliberately does not invent acquisition-specific sensor locations. EEG/MEG/fNIRS coordinates, channel definitions, time series, and fMRI statistical volumes/samples must come from your experiment or coregistration pipeline and be transformed into the same atlas-centered anatomical RAS millimetre frame. The origin is the atlas anatomical bounding-box midpoint, not an MNI/template, scanner, or anterior-commissure origin.
