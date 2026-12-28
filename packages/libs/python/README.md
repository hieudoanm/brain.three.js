# brainthree Python

Python utilities for loading the brain.three.js multimodal whole-brain GLB.

The implementation is intentionally dependency-free at runtime: it parses the
GLB container, glTF JSON, accessors, embedded atlas metadata, mesh geometry,
triangle indices, `_REGION` labels, colors, and multimodal provenance using only
the Python standard library.

## Quick start

```python
from brainthree import load_brain

atlas = load_brain()
print(len(atlas.structures))          # 283
print(atlas.region_names[:5])
precentral = atlas.structures_by_name["L_precentral_gyrus"]
print(precentral.vertex_count, precentral.system)
```

`brain.glb` is packaged under `brainthree/assets/models/` and is included in the
wheel. In a repository checkout the loader can also fall back to the source
artifact in `packages/models/atlases/`; `BRAINTHREE_MODELS` remains an explicit
override.

Runnable software-rendered examples live in
[`examples/python`](../../../examples/python/). They demonstrate anatomical
selection plus EEG/MEG/fMRI/fNIRS/connectome-style overlays without third-party
Python runtime dependencies.

By default coordinates are anatomical RAS millimetres: `x` right, `y` anterior,
`z` superior, with the origin at the atlas anatomical bounding-box midpoint (a
visualization origin, not MNI/scanner/AC-PC). Pass `coordinate_system="gltf"`
for raw metre-scale glTF coordinates. User-supplied multimodal sensor/sample
positions should be coregistered into the anatomical RAS frame.

## License and attribution

The Python package's code is MIT licensed. The bundled anatomical geometry is a
CC-BY-4.0-licensed modification of Human Reference Atlas brain models by Kristen
Browne and Heidi Schlehlein; preserve the attribution recorded in the GLB
metadata and the packaged `brainthree/DATA_LICENSES.md` file.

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
