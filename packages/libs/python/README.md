# brainthree Python

Python utilities for loading brain.three.js GLB brain models.

The implementation is intentionally dependency-free at runtime: it parses the
GLB container, glTF JSON, accessors, embedded atlas metadata, mesh geometry,
triangle indices, and `_REGION` per-vertex labels using only the Python standard
library.

## Quick start

```python
from brainthree import load_brainthree20

atlas = load_brainthree20()
print(atlas.region_names)
print(atlas.hemispheres["L"].vertex_count)
```

`brainthree20.glb` is packaged under `brainthree/assets/models/` and is included
in the wheel. In a repository checkout the loader can also fall back to the
source artifact in `packages/models/atlases/`; `BRAINTHREE_MODELS` remains an
explicit override.

Runnable software-rendered examples live in
[`examples/python`](../../../examples/python/) and generate PNG cortical plots
without third-party Python dependencies. They are packaged as a uv project with
this directory as an editable local dependency.

By default coordinates are returned as brain.three.js neuroimaging coordinates
in millimetres: `x` lateral, `y` anterior, `z` superior. Pass
`coordinate_system="gltf"` for raw metre-scale glTF coordinates.

## Test

```bash
cd packages/libs/python
uv sync --locked
uv run python -m unittest discover -s tests -v
```

From the repository root:

```bash
pnpm python:test
```
