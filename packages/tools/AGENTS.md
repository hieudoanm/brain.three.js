# AGENTS.md — packages/tools

Asset pipeline for `packages/libs` (`@brain.three.js/core`/`@brain.three.js/react`). Python/uv projects — not part of the pnpm workspace (no `package.json`).

## Layout

- `convert/` — `convert.py` converts yabplot registry resources into the web-ready binary bins + `manifest.json` committed under `packages/libs/assets/` (and `assets-extra/` for the heavy tract atlases). Accepts `--custom-cortical/--custom-subcortical/--custom-tracts` for user atlases; default `--out` is `packages/libs/assets`.
- `reference/` — `gen_fixtures.py` / `gen_nifti_fixture.py` generate the numeric fixtures the vitest suite compares against (`packages/libs/test/fixtures/`).

## Commands

```bash
cd packages/tools/convert && uv run python convert.py --only cortical aparc
cd packages/tools/reference && uv run python gen_fixtures.py
```

`packages/libs/core` exposes these as `pnpm --filter @brain.three.js/core convert` and `node packages/libs/scripts/fetch-assets.mjs` (heavy tract atlases).

## Conventions

- Both projects depend on the Python `yabplot` via a relative path source (`../../../../../teanijarv/yabplot`) — keep the `uv.lock` `directory` entries in sync if the path depth changes.
- Outputs are committed binaries — regenerate deterministically, never hand-edit `packages/libs/assets/`.
