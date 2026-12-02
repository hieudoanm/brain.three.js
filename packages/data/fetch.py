#!/usr/bin/env python3
"""Download the FlyWire whole-brain connectome release (Zenodo 10676866).

Files land in packages/data/raw/. The 9.5 GB synapses feather is fetched
last and can be skipped with --no-synapses for a quick metadata pull.
"""

import argparse
import json
import sys
import urllib.request
from pathlib import Path

RECORD = "10676866"
API = f"https://zenodo.org/api/records/{RECORD}"
RAW = Path(__file__).parent / "raw"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--no-synapses",
        action="store_true",
        help="skip the ~9.5 GB flywire_synapses feather",
    )
    args = parser.parse_args()

    with urllib.request.urlopen(API) as resp:
        record = json.load(resp)

    files = record["files"]
    print(f"{record['metadata']['title']} — {len(files)} files")

    for f in sorted(files, key=lambda x: -x["size"]):
        name = f["key"]
        if args.no_synapses and "synapses" in name:
            print(f"skip  {name} ({f['size'] / 1e9:.1f} GB)")
            continue
        dest = RAW / name
        if dest.exists() and dest.stat().st_size == f["size"]:
            print(f"have  {name}")
            continue
        print(f"get   {name} ({f['size'] / 1e6:.0f} MB)")
        urllib.request.urlretrieve(f["links"]["self"], dest)
        print(f"done  {name}")


if __name__ == "__main__":
    sys.exit(main())
