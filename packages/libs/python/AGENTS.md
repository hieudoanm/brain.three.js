# AGENTS.md — packages/libs/python

Python library for shared brain.three.js models.

## Layout

- `src/brainthree/glb.py` — dependency-free GLB container/accessor parser.
- `src/brainthree/models.py` — cortical-atlas metadata, mesh, labels, coordinate
  conversion.
- `tests/` — stdlib `unittest` suite; must consume `packages/models`, not copied
  fixtures.

## Commands

```bash
pnpm --filter @brain.three.js/python test
PYTHONPATH=src python3 -m unittest discover -s tests -v
```

## Conventions

- Runtime code stays dependency-free unless a feature truly needs numpy or a
  visualization backend.
- `packages/models` is the source of truth for GLB artifacts; never vendor a
  copy here.
