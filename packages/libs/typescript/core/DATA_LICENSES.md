# Data & asset licenses

## brain.glb anatomical geometry

`assets/models/brain.glb` is a modified, sex-averaged derivative of the
following Human Reference Atlas models:

- Kristen Browne and Heidi Schlehlein. 2023. _3D Reference Organ for Brain,
  Female v1.3_. HuBMAP / Human Reference Atlas.
  <https://doi.org/10.48539/HBM425.NDKM.969>
- Kristen Browne and Heidi Schlehlein. 2023. _3D Reference Organ for Brain,
  Male v1.3_. HuBMAP / Human Reference Atlas.
  <https://doi.org/10.48539/HBM929.XKCL.339>

Both source models are licensed under Creative Commons Attribution 4.0
International (CC BY 4.0): <https://creativecommons.org/licenses/by/4.0/>. They
are based on the Allen Human Reference Atlas — 3D, 2020 (Ding et al. 2016,
<https://doi.org/10.1002/cne.24080>).

The derived GLB retains anatomical structure geometry and ontology metadata but
modifies the sources by topologically matching and sex-averaging corresponding
male/female structures, recentering coordinates, assigning categorical
visualization colors, relabeling structures for this atlas, removing numerically
zero-area source triangles, and adding a smooth scalp visualization scaffold.
Preserve this attribution when redistributing the GLB or visualizations derived
from it.

The anatomy is reference-derived but is not validated for clinical inference,
individual-subject analysis, surgical planning, or spatially precise scientific
claims. The scalp scaffold is an ellipsoidal visualization aid, not a measured
head/scalp/skull model.

## Code license

Package code remains MIT licensed. Parts of the low-level rendering
implementation were originally derived from the MIT-licensed
`teanijarv/yabplot` project. The copyright and permission notices in `LICENSE`
must be preserved.
