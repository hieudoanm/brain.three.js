#!/usr/bin/env python3
"""Regenerate, validate, render, and distribute the consolidated brain.glb."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parents[1]
GENERATOR = ROOT / "scripts" / "create_brain.py"
RENDERER = ROOT / "scripts" / "render_brain_preview.py"
OUT = ROOT / "atlases" / "brain.glb"
PREVIEW = ROOT / "atlases" / "brain-preview.png"
EXPECTED_ARTIFACTS = (OUT,)
MAC_BLENDER = Path("/Applications/Blender.app/Contents/MacOS/Blender")
ARTIFACT_TARGETS = (
    REPO_ROOT / "packages" / "libs" / "typescript" / "core" / "assets" / "models",
    REPO_ROOT / "packages" / "libs" / "python" / "src" / "brainthree" / "assets" / "models",
)


def blender_executable() -> str:
    configured = os.environ.get("BLENDER")
    if configured:
        return configured
    if MAC_BLENDER.is_file():
        return str(MAC_BLENDER)
    found = shutil.which("blender")
    if found:
        return found
    raise RuntimeError(
        "Blender was not found; install Blender or set BLENDER=/path/to/blender"
    )


def distribute_artifacts() -> None:
    sources = [path for path in EXPECTED_ARTIFACTS if path.is_file()]
    if len(sources) != len(EXPECTED_ARTIFACTS):
        raise RuntimeError("generation succeeded but brain.glb is missing")
    for target in ARTIFACT_TARGETS:
        target.mkdir(parents=True, exist_ok=True)
        for stale in target.glob("*.glb"):
            stale.unlink()
        for source in sources:
            shutil.copy2(source, target / source.name)
        print(f"[models] copied {len(sources)} GLB artifact(s) -> {target}")


def run(command: list[str]) -> int:
    return subprocess.run(command, cwd=ROOT, check=False).returncode


def main() -> int:
    try:
        blender = blender_executable()
    except RuntimeError as exc:
        print(f"[models] {exc}", file=sys.stderr)
        return 1

    result = run(
        [sys.executable, str(GENERATOR), "--out", str(OUT), *sys.argv[1:]]
    )
    if result != 0:
        return result

    result = run(
        [
            blender,
            "--background",
            "--factory-startup",
            "--python",
            str(RENDERER),
            "--",
            str(OUT),
            str(PREVIEW),
        ]
    )
    if result != 0:
        return result

    validation = run(
        [sys.executable, str(ROOT / "scripts" / "validate_models.py"), *map(str, EXPECTED_ARTIFACTS)]
    )
    if validation != 0:
        print("[models] validation failed; artifacts were not distributed", file=sys.stderr)
        return validation

    try:
        distribute_artifacts()
    except (OSError, RuntimeError) as exc:
        print(f"[models] artifact distribution failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
