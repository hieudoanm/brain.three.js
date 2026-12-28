#!/usr/bin/env python3
"""Fetch the pinned CC-BY-4.0 Human Reference Atlas input GLBs."""

from __future__ import annotations

import hashlib
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from create_brain import REFERENCE_SOURCES  # noqa: E402


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def main() -> int:
    target_dir = ROOT / "references"
    target_dir.mkdir(parents=True, exist_ok=True)
    failed = False
    for filename, source in REFERENCE_SOURCES.items():
        target = target_dir / filename
        expected = source["sha256"]
        if target.is_file() and sha256(target.read_bytes()) == expected:
            print(f"[models] reference ok: {filename}")
            continue
        print(f"[models] downloading {source['title']} -> {target}")
        try:
            with urllib.request.urlopen(source["url"], timeout=120) as response:
                payload = response.read()
        except (OSError, TimeoutError) as exc:
            print(f"[models] failed to download {filename}: {exc}", file=sys.stderr)
            failed = True
            continue
        actual = sha256(payload)
        if actual != expected:
            print(
                f"[models] refusing {filename}: sha256 mismatch "
                f"(expected {expected}, got {actual})",
                file=sys.stderr,
            )
            failed = True
            continue
        target.write_bytes(payload)
        print(f"[models] wrote {filename} ({len(payload) / 1e6:.1f} MB)")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
