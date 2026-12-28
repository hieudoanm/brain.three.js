## brainthree20

`brainthree20` is currently the bundled cortical atlas. It is a procedural, stylized bilateral macro-parcellation generated in Blender.

| Property         | Value                          |
| ---------------- | ------------------------------ |
| file             | `models/brainthree20.glb`      |
| hemispheres      | `Hemisphere_L`, `Hemisphere_R` |
| vertices         | 10,242 per hemisphere          |
| regions          | 20 total — 10 bilateral pairs  |
| label attribute  | `_REGION`                      |
| colour attribute | `COLOR_0`                      |
| metadata         | glTF `extras.atlasJson`        |

Region bases: frontal pole, dorsolateral frontal, orbitofrontal, sensorimotor, superior parietal, inferior parietal, occipital, superior temporal, inferior temporal, and medial cortical. Runtime names are prefixed with `L_` or `R_`.

## Accuracy caveat

This atlas is original and useful for visualization development, but it is **not anatomically validated**. Do not use it for clinical inference, scientific anatomical claims, individual-subject analysis, or spatially precise neuroimaging interpretation.

## Colormaps

The active core uses small built-in colormaps rather than converted matplotlib/cmocean binary assets: `coolwarm`, `viridis`, `plasma`, `greys`, and `gray`.

## Legacy atlases

The previous yabplot-derived cortical, subcortical, tract, surface, and colormap assets are archived in `drive/projects/yablot.js`. They are not part of the active brain.three.js runtime.
