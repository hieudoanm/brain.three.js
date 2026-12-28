# Python examples

These examples load the packaged `brainthree20.glb` atlas through the
dependency-free `brainthree` Python loader and render six cortical plots to PNG.

The renderer in `brain_render.py` is a small software rasterizer written with
only the Python standard library. It is intended as a readable example and test
fixture generator, not as a replacement for a hardware-accelerated scientific
renderer such as PyVista.

## Run

This directory is a uv project pinned to Python 3.15.3 for local development and
supports Python 3.10+. It uses the local `packages/libs/python` package as an
editable dependency.

```bash
cd examples/python
uv sync
uv run python render_examples.py
```

Pass a directory to write elsewhere:

```bash
uv run python render_examples.py /tmp/brainthree-renders
```

The scripts also work with plain `python3` inside a repository checkout by
falling back to the local package source path, but uv is the canonical
reproducible workflow.

## Outputs

Generated files are written to `renders/`:

| File                              | Example                                           |
| --------------------------------- | ------------------------------------------------- |
| `01-cortical-atlas.png`           | categorical `brainthree20` atlas, four views      |
| `02-cortical-sculpted.png`        | sparse region-wise data, sculpted shading         |
| `03-cortical-matte-blur.png`      | full region array, viridis, blurred vertex values |
| `04-cortical-contours.png`        | flat style with all region-boundary contours      |
| `05-cortical-contours-glossy.png` | glossy style with per-region contour styling      |
| `06-cortical-sketch.png`          | flat sketch-like style with stipple dots          |

`brainthree20` is procedural/stylized and is not anatomically validated.
