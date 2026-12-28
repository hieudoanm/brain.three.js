#!/usr/bin/env python3
"""Render the brainthree20 gallery examples to PNG files."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

try:
    from brainthree import load_brainthree20
except ModuleNotFoundError as exc:
    if exc.name != "brainthree":
        raise
    sys.path.insert(0, str(ROOT / "packages" / "libs" / "python" / "src"))
    from brainthree import load_brainthree20

from brain_render import prepare_mesh, render_plot

ZOOM = 0.9
LATS = ("left_lateral", "right_lateral")
LATS_MED = ("left_lateral", "left_medial", "right_medial", "right_lateral")
ALL_FOUR = ("left_lateral", "superior", "right_lateral", "posterior")
SENSORIMOTOR_DATA = {
    "L_sensorimotor": 1.2,
    "R_sensorimotor": 0.8,
    "L_frontal_pole": -0.5,
}


def full_array():
    return [
        math.sin(index * 1.7) * 1.5 + ((index * 37) % 11) / 10 - 0.5
        for index in range(20)
    ]


EXAMPLES = [
    {
        "filename": "01-cortical-atlas.png",
        "data": None,
        "views": ALL_FOUR,
        "style": "default",
    },
    {
        "filename": "02-cortical-sculpted.png",
        "data": SENSORIMOTOR_DATA,
        "views": LATS_MED,
        "style": "sculpted",
        "cmap": "coolwarm",
    },
    {
        "filename": "03-cortical-matte-blur.png",
        "data": full_array(),
        "views": ALL_FOUR,
        "style": "matte",
        "cmap": "viridis",
        "vminmax": (-2.0, 2.0),
        "blur": 4,
    },
    {
        "filename": "04-cortical-contours.png",
        "data": SENSORIMOTOR_DATA,
        "views": LATS,
        "style": "flat",
        "cmap": "greys",
        "contours": {"*": {"color": "black", "line_width": 1.2}},
    },
    {
        "filename": "05-cortical-contours-glossy.png",
        "data": SENSORIMOTOR_DATA,
        "views": ("left_lateral", "superior"),
        "style": "glossy",
        "cmap": "plasma",
        "contours": {
            "L_sensorimotor": {"color": "red", "line_width": 2.2},
            "R_sensorimotor": {"color": "white", "line_width": 1.8},
        },
    },
    {
        "filename": "06-cortical-sketch.png",
        "data": SENSORIMOTOR_DATA,
        "views": ("left_lateral", "superior", "right_lateral", "inferior"),
        "style": "sketch",
    },
]


def main():
    output_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "renders"
    atlas = load_brainthree20()
    meshes = {key: prepare_mesh(mesh) for key, mesh in atlas.hemispheres.items()}
    for example in EXAMPLES:
        kwargs = dict(example)
        filename = kwargs.pop("filename")
        output = render_plot(
            atlas,
            meshes,
            output_dir / filename,
            zoom=ZOOM,
            **kwargs,
        )
        print(output)


if __name__ == "__main__":
    main()
