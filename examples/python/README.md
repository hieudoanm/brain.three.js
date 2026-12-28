# Python examples

These examples load the packaged multimodal `brain.glb` atlas through the
dependency-free `brainthree` Python loader and render cortical anatomy,
subcortical anatomy, and EEG/MEG/fMRI/fNIRS/connectome-style overlays to PNG.

The renderer in `brain_render.py` is a small standard-library software triangle
renderer with z-buffering and directional shading. It renders each view at
420×320 pixels by default and is intended as a readable example and test fixture
generator, not as a replacement for a hardware-accelerated scientific renderer
such as PyVista. Sensor positions in these files are illustrative only; real
EEG/MEG/fNIRS coordinates and fMRI sample positions must come from a
coregistered experiment in atlas-centered anatomical RAS millimetres.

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

| File                          | Example                                                   |
| ----------------------------- | --------------------------------------------------------- |
| `01-cortical-atlas.png`       | categorical cortical anatomy                              |
| `02-cortical-region-data.png` | continuous structure-wise cortical data                   |
| `03-deep-anatomy.png`         | subcortical, thalamic, brainstem, and ventricular systems |
| `04-eeg-electrodes.png`       | EEG electrodes over the scalp scaffold                    |
| `05-meg-sensors.png`          | MEG sensor positions and orientations                     |
| `06-fmri-points.png`          | fMRI statistical/activation samples                       |
| `07-fnirs-channels.png`       | fNIRS optodes and channel connections                     |
| `08-multimodal-overview.png`  | combined EEG/MEG/fMRI/fNIRS/connectome visualization      |
| `09-connectome-network.png`   | weighted anatomical connectome network                    |

The bundled anatomy is a CC-BY-4.0 Human Reference Atlas derivative. Preserve
attribution when redistributing rendered outputs; see
`packages/libs/typescript/core/DATA_LICENSES.md`.
