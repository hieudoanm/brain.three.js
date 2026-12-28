# AGENTS.md — packages/libs/python

Python library for brain.three.js GLB models.

## Layout

- `src/brainthree/glb.py` — dependency-free GLB container/accessor parser.
- `src/brainthree/models.py` — multimodal brain metadata, structure meshes,
  labels, colors, coordinate conversion, and model discovery.
- `src/brainthree/DATA_LICENSES.md` — packaged anatomical attribution/license
  documentation kept in sync with the TypeScript core copy.
- `src/brainthree/assets/models/` — packaged GLB artifacts copied automatically
  by `packages/models/scripts/generate.py`; do not hand-edit.
- `tests/` — stdlib `unittest` suite consuming the packaged artifact.
- `pyproject.toml`, `.python-version`, `uv.lock` — Python/uv project
  configuration. There is intentionally no `package.json`.

## Commands

```bash
uv --directory packages/libs/python sync --locked
uv --directory packages/libs/python run python -m unittest discover -s tests -v
```

Root convenience: `pnpm python:test`.

## Conventions

- Runtime code stays dependency-free unless a feature truly needs numpy or a
  visualization backend.
- `packages/models` is the source of truth for GLB artifacts. The copy under
  `src/brainthree/assets/models/` is generated distribution content, not a
  hand-maintained fixture.
- Keep the packaged GLB byte-identical to `packages/models/atlases/brain.glb`.
