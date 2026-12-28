#!/usr/bin/env python3
"""Render multimodal brain.glb examples to PNG files."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

try:
    from brainthree import load_brain
except ModuleNotFoundError as exc:
    if exc.name != "brainthree":
        raise
    sys.path.insert(0, str(ROOT / "packages" / "libs" / "python" / "src"))
    from brainthree import load_brain

from brain_render import render_brain_plot

LATS = ("left_lateral", "superior", "right_lateral")
MEDIAL = ("left_lateral", "left_medial", "right_medial", "right_lateral")

# Illustrative coordinates only. Real sensor/sample positions must come from a
# coregistered experiment in atlas-centered anatomical RAS millimetres.
EEG = {
    "electrodes": [
        {"name": "Fz", "position": [0, 72, 82], "value": 0.8},
        {"name": "Cz", "position": [0, 0, 103], "value": 1.6},
        {"name": "Pz", "position": [0, -72, 78], "value": -0.4},
        {"name": "C3", "position": [-55, -5, 82], "value": -1.1},
        {"name": "C4", "position": [55, -5, 82], "value": 0.7},
        {"name": "T3", "position": [-82, -5, 18], "value": 0.2},
        {"name": "T4", "position": [82, -5, 18], "value": -0.6},
    ]
}
MEG = {
    "orientation_length": 13.0,
    "sensors": [
        {"name": "MLC1", "position": [-62, 20, 82], "orientation": [-0.7, 0.1, 0.7], "value": 0.9},
        {"name": "MRC1", "position": [62, 20, 82], "orientation": [0.7, 0.1, 0.7], "value": -0.5},
        {"name": "MZC1", "position": [0, 10, 104], "orientation": [0.0, 0.0, 1.0], "value": 1.4},
        {"name": "MLO1", "position": [-48, -78, 45], "orientation": [-0.45, -0.82, 0.32], "value": -1.0},
        {"name": "MRO1", "position": [48, -78, 45], "orientation": [0.45, -0.82, 0.32], "value": 0.4},
    ],
}
FMRI = {
    "points": [
        [-31, -8, 52],
        [-34, -10, 55],
        [31, -8, 52],
        [34, -10, 55],
        [-18, -78, 35],
        [18, -78, 35],
    ],
    "values": [4.8, 4.1, 3.7, 3.1, 2.8, 2.4],
}
FNIRS = {
    "sources": [
        {"name": "S1", "position": [-38, 52, 76]},
        {"name": "S2", "position": [-18, 68, 82]},
        {"name": "S3", "position": [18, 68, 82]},
    ],
    "detectors": [
        {"name": "D1", "position": [-58, 38, 66]},
        {"name": "D2", "position": [-30, 36, 86]},
        {"name": "D3", "position": [4, 45, 94]},
        {"name": "D4", "position": [42, 42, 76]},
    ],
    "channels": [
        {"source": "S1", "detector": "D1", "value": 1.7},
        {"source": "S1", "detector": "D2", "value": 0.8},
        {"source": "S2", "detector": "D2", "value": -0.5},
        {"source": "S2", "detector": "D3", "value": 1.2},
        {"source": "S3", "detector": "D3", "value": -0.9},
        {"source": "S3", "detector": "D4", "value": 0.5},
    ],
}
MOTOR_DATA = {
    "L_precentral_gyrus": 1.9,
    "R_precentral_gyrus": 1.3,
    "L_postcentral_gyrus": 1.0,
    "R_postcentral_gyrus": 0.7,
    "L_superior_frontal_gyrus": -0.5,
    "R_superior_frontal_gyrus": -0.3,
}

CONNECTOME_NODES = [
    {"name": "L motor", "region": "L_precentral_gyrus", "value": 1.5},
    {"name": "R motor", "region": "R_precentral_gyrus", "value": 1.1},
    {"name": "L sensory", "region": "L_postcentral_gyrus", "value": 0.8},
    {"name": "R sensory", "region": "R_postcentral_gyrus", "value": 0.6},
    {"name": "L temporal", "region": "L_superior_temporal_gyrus", "value": -0.5},
    {"name": "R temporal", "region": "R_superior_temporal_gyrus", "value": -0.2},
]
CONNECTOME_MATRIX = [[0.0 for _ in CONNECTOME_NODES] for _ in CONNECTOME_NODES]
for source, target, value in [
    (0, 1, 0.55),
    (0, 2, 0.9),
    (1, 3, 0.75),
    (2, 3, 0.35),
    (2, 4, 0.65),
    (3, 5, 0.5),
    (4, 5, 0.4),
    (0, 4, 0.25),
]:
    CONNECTOME_MATRIX[source][target] = value
    CONNECTOME_MATRIX[target][source] = value
CONNECTOME = {
    "nodes": CONNECTOME_NODES,
    "matrix": CONNECTOME_MATRIX,
    "threshold": 0.2,
    "curvature": 0.28,
    "curve_segments": 18,
    "edge_radius": 1.1,
    "node_radius": 2.7,
}
CONNECTOME_OVERVIEW = {
    **CONNECTOME,
    "opacity": 0.55,
    "edge_radius": 0.7,
    "node_radius": 1.8,
}

EXAMPLES = [
    {
        "filename": "01-cortical-atlas.png",
        "systems": ["cortical"],
        "views": ("left_lateral", "superior", "right_lateral", "inferior"),
    },
    {
        "filename": "02-cortical-region-data.png",
        "systems": ["cortical"],
        "data": MOTOR_DATA,
        "views": MEDIAL,
        "cmap": "coolwarm",
        "vminmax": (-2.0, 2.0),
    },
    {
        "filename": "03-deep-anatomy.png",
        "systems": ["subcortical", "thalamic", "brainstem", "ventricular"],
        "views": ("left_lateral", "superior", "right_lateral", "posterior"),
        "zoom": 1.0,
    },
    {
        "filename": "04-eeg-electrodes.png",
        "systems": ["cortical"],
        "views": LATS,
        "show_scaffold": True,
        "eeg": EEG,
        "cmap": "coolwarm",
        "vminmax": (-2.0, 2.0),
    },
    {
        "filename": "05-meg-sensors.png",
        "systems": ["cortical"],
        "views": ("left_lateral", "superior", "right_lateral"),
        "show_scaffold": True,
        "meg": MEG,
        "cmap": "viridis",
        "vminmax": (-2.0, 2.0),
    },
    {
        "filename": "06-fmri-points.png",
        "systems": ["cortical"],
        "views": MEDIAL,
        "fmri": FMRI,
        "cmap": "plasma",
        "vminmax": (0.0, 5.0),
    },
    {
        "filename": "07-fnirs-channels.png",
        "systems": ["cortical"],
        "views": ("left_lateral", "superior", "right_lateral"),
        "show_scaffold": True,
        "fnirs": FNIRS,
        "cmap": "coolwarm",
        "vminmax": (-2.0, 2.0),
    },
    {
        "filename": "08-multimodal-overview.png",
        "systems": ["cortical"],
        "views": ("left_lateral", "superior", "right_lateral", "anterior"),
        "show_scaffold": True,
        "eeg": EEG,
        "meg": MEG,
        "fmri": FMRI,
        "fnirs": FNIRS,
        "connectome": CONNECTOME_OVERVIEW,
        "cmap": "coolwarm",
        "vminmax": (-2.0, 2.0),
    },
    {
        "filename": "09-connectome-network.png",
        "systems": ["cortical"],
        "views": ("left_lateral", "superior", "right_lateral"),
        "connectome": CONNECTOME,
        "cmap": "viridis",
        "vminmax": (-1.0, 1.5),
    },
]


def main():
    output_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "renders"
    atlas = load_brain()
    for example in EXAMPLES:
        kwargs = dict(example)
        filename = kwargs.pop("filename")
        output = render_brain_plot(atlas, output_dir / filename, **kwargs)
        print(output)


if __name__ == "__main__":
    main()
