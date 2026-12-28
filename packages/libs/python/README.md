# brainthree Python

Python utilities for loading the shared models in `packages/models`.

The initial implementation is intentionally dependency-free: it parses the GLB
container, glTF JSON, accessors, embedded atlas metadata, mesh geometry,
triangle indices, and `_REGION` per-vertex labels using only the Python standard
library.

## Quick start

```python
from brainthree import load_brainthree20

atlas = load_brainthree20()
print(atlas.region_names)
print(atlas.hemispheres["L"].vertex_count)
```

By default coordinates are returned as brain.three.js neuroimaging coordinates
in millimetres: `x` lateral, `y` anterior, `z` superior. Pass
`coordinate_system="gltf"` for raw metre-scale glTF coordinates.

The loader discovers `packages/models/atlases/brainthree20.glb` from a
repository checkout. Outside the monorepo, pass the GLB path explicitly or set
`BRAINTHREE_MODELS` to the model directory or file.

## Test

```bash
pnpm --filter @brain.three.js/python test
# or directly:
PYTHONPATH=src python3 -m unittest discover -s tests -v
```
