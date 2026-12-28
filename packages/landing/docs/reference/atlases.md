## brain

`brain` is the bundled multimodal whole-brain atlas. It is derived by registering and sex-averaging CC-BY-4.0 Human Reference Atlas Allen brain meshes, then cleaning numerically zero-area source triangles and embedding multimodal metadata.

| Property              | Value                                     |
| --------------------- | ----------------------------------------- |
| file                  | `models/brain.glb`                        |
| anatomical structures | 283                                       |
| bilateral bases       | 141 left/right pairs                      |
| midline structures    | optic chiasm                              |
| vertices              | 329,369 including scalp scaffold          |
| triangles             | 665,278 including scalp scaffold          |
| label attribute       | `_REGION`                                 |
| colour attribute      | `COLOR_0`                                 |
| metadata              | glTF `extras.atlasJson`                   |
| overlay coordinates   | atlas-centered anatomical RAS millimetres |

Anatomical systems include cortical, subcortical, thalamic, cerebellar, brainstem, white-matter tract, and ventricular structures. Runtime names are prefixed with `L_`, `R_`, or `M_`.

## Attribution and license

The bundled anatomical geometry is a modified CC-BY-4.0 derivative of _3D Reference Organ for Brain, Female v1.3_ and _Male v1.3_ by Kristen Browne and Heidi Schlehlein (HuBMAP / Human Reference Atlas), based on the Allen Human Reference Atlas. Preserve the attribution embedded in the GLB and documented in the core package `DATA_LICENSES.md` when redistributing the atlas or derived visualizations.

## Scalp scaffold

`M_scalp_surface` is a smooth ellipsoidal visualization scaffold fitted around the reference brain. It is useful for framing EEG and fNIRS overlays, but it is **not** a measured scalp, skull, or individual head model.

## Accuracy caveat

The anatomy is reference-derived and useful for visualization development, but it is **not validated for clinical inference, individual-subject analysis, surgical planning, or spatially precise scientific claims**. Acquisition-specific sensor positions and imaging data must be coregistered externally.

## Colormaps

The active core uses small built-in colormaps: `coolwarm`, `viridis`, `plasma`, `greys`, and `gray`.

## Legacy atlases

The previous yabplot-derived assets are archived in `drive/projects/yablot.js`. They are not part of the active brain.three.js runtime.
