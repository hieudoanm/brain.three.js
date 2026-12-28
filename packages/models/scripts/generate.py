#!/usr/bin/env python3
"""Regenerate the shared Blender atlas models."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parents[1]
GENERATOR = ROOT / "scripts" / "create_brainthree20.py"
OUT = ROOT / "atlases" / "brainthree20.glb"
PREVIEW = ROOT / "atlases" / "brainthree20-preview.png"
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
    sources = sorted((ROOT / "atlases").glob("*.glb"))
    if not sources:
        raise RuntimeError("generation succeeded but no GLB artifacts were produced")
    for target in ARTIFACT_TARGETS:
        target.mkdir(parents=True, exist_ok=True)
        for stale in target.glob("*.glb"):
            stale.unlink()
        for source in sources:
            shutil.copy2(source, target / source.name)
        print(f"[models] copied {len(sources)} GLB artifact(s) -> {target}")


def main() -> int:
    try:
        blender = blender_executable()
    except RuntimeError as exc:
        print(f"[models] {exc}", file=sys.stderr)
        return 1

    command = [
        blender,
        "--background",
        "--factory-startup",
        "--python",
        str(GENERATOR),
        "--",
        "--out",
        str(OUT),
        "--preview",
        str(PREVIEW),
        *sys.argv[1:],
    ]
    result = subprocess.run(command, cwd=ROOT, check=False)
    if result.returncode != 0:
        return result.returncode

    validation = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate_models.py")],
        cwd=ROOT,
        check=False,
    )
    if validation.returncode != 0:
        print("[models] validation failed; artifacts were not distributed", file=sys.stderr)
        return validation.returncode

    try:
        distribute_artifacts()
    except (OSError, RuntimeError) as exc:
        print(f"[models] artifact distribution failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
