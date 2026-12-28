#!/usr/bin/env python3
"""Generate the independent brainthree20 cortical atlas as a GLB.

Run from the repository root:

    /Applications/Blender.app/Contents/MacOS/Blender \
      --background --factory-startup \
      --python packages/models/scripts/create_brainthree20.py -- \
      --out packages/models/atlases/brainthree20.glb \
      --preview packages/models/atlases/brainthree20-preview.png

The atlas is procedural and original to brain.three.js. It is a stylized
macro-parcellation for development/visualization, not a clinical anatomical
atlas. Distances are generated in millimetres for convenient cortical folding
math, then written in metres because glTF uses metre-scale units.
"""

from __future__ import annotations

import argparse
import colorsys
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ATLAS_ID = "brainthree20"
ATLAS_VERSION = "0.0.1"
SCHEMA = "brain.three.js/glb-cortical-atlas"
SCHEMA_VERSION = 1
GENERATOR = "brain.three.js/packages/models/scripts/create_brainthree20.py"

# Ten bilateral macro-regions. The spatial classifier below is intentionally
# simple and inspectable; the labels are semantic conveniences, not claims of
# neuroanatomical accuracy.
BASE_REGIONS = [
    "frontal_pole",
    "dorsolateral_frontal",
    "orbitofrontal",
    "sensorimotor",
    "superior_parietal",
    "inferior_parietal",
    "occipital",
    "superior_temporal",
    "inferior_temporal",
    "medial_cortical",
]

BASE_HUES = [0.00, 0.07, 0.13, 0.31, 0.43, 0.50, 0.60, 0.70, 0.80, 0.90]


def clamp(value: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, value))


def smoothstep(edge0: float, edge1: float, value: float) -> float:
    t = clamp((value - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def narrow_groove(phase: float) -> float:
    """Narrow periodic ridge used to carve sulcus-like lines."""
    return 1.0 - smoothstep(0.12, 0.55, abs(math.sin(phase)))


def region_color(base_index: int, hemi: str) -> tuple[float, float, float]:
    """Related bilateral hues, with enough L/R separation for categorical use."""
    hue = BASE_HUES[base_index]
    if hemi == "L":
        return colorsys.hsv_to_rgb(hue, 0.86, 0.72)
    return colorsys.hsv_to_rgb((hue + 0.035) % 1.0, 0.68, 0.82)


def region_table() -> list[dict]:
    regions = []
    for hemi, offset in (("L", 0), ("R", 10)):
        for index, base in enumerate(BASE_REGIONS):
            color = region_color(index, hemi)
            regions.append(
                {
                    "id": offset + index + 1,
                    "name": f"{hemi}_{base}",
                    "baseName": base,
                    "hemisphere": hemi,
                    "color": [round(c, 6) for c in color],
                }
            )
    return regions


REGIONS = region_table()
REGION_BY_ID = {entry["id"]: entry for entry in REGIONS}


def atlas_metadata(hemispheres: dict | None = None, subdivisions: int = 7) -> dict:
    dense_names = ["Unknown"]
    dense_colors = [[1.0, 1.0, 1.0]]
    for region in REGIONS:
        dense_names.append(region["name"])
        dense_colors.append(region["color"])

    return {
        "id": ATLAS_ID,
        "name": "brain.three.js Cortex 20",
        "version": ATLAS_VERSION,
        "kind": "procedural_cortical_macro_atlas",
        "schema": SCHEMA,
        "schemaVersion": SCHEMA_VERSION,
        "license": "MIT",
        "generator": GENERATOR,
        "generation": {
            "deterministic": True,
            "topology": "blender_icosphere",
            "subdivisions": subdivisions,
            "orientation": "outward",
            "morphology": {
                "base": "asymmetric cortical shell with flattened medial wall",
                "folding": (
                    "interfered mesh-diffusion labyrinths constrained by named "
                    "sulci and regionally oriented secondary waves"
                ),
                "namedSulci": len(MAJOR_SULCI),
                "gyralCrownOutwardMillimetres": 2.8,
                "petalia": "right-frontal and left-occipital asymmetry",
                "ventralFolding": (
                    "mediolateral phase variation creates anterior-posterior "
                    "fusiform/inferior-temporal folds"
                ),
                "ventralSulci": (
                    "olfactory, collateral, and fusiform/occipitotemporal "
                    "landmarks are mediolaterally localized"
                ),
                "foldScale": (
                    "broadened mesh-diffusion wavelength and rounded gyral "
                    "crown inflation informed by reference cortical gyri"
                ),
                "foldTermination": (
                    "two-octave low-frequency patch noise smoothly fades "
                    "secondary relief so sulci terminate and reappear"
                ),
                "medialFolding": "low-amplitude radial secondary folds",
                "surfaceFiltering": "two volume-preserving Taubin smoothing pairs",
            },
        },
        "classifier": {
            "type": "hemisphere_specific_noise_warped_weighted_nearest_center",
            "coordinateUnits": "millimetres",
            "axisWeights": {"x": 22.0, "y": 29.0, "z": 23.0},
            "territoryScales": REGION_TERRITORY_SCALES,
            "referenceInspiredVertexSharesPercent": REFERENCE_VERTEX_SHARES,
            "referenceShareNote": (
                "targets derive from cortical structure vertex counts in the "
                "local Visible Human/Allen reference GLBs; they guide macroscopic "
                "proportions but are not a claim of anatomical validation"
            ),
            "boundaryNoise": {
                "type": "deterministic_trilinear_value_noise",
                "octaves": 2,
                "largeScalesMillimetres": {"x": 38.0, "y": 42.0, "z": 40.0},
                "smallScalesMillimetres": {"x": 19.0, "y": 21.0, "z": 20.0},
            },
            "dorsalAnteriorShear": 0.38,
            "territoryConnectivity": (
                "small disconnected label islands are reassigned to their "
                "dominant neighbouring macro-region"
            ),
            "centers": REGION_CENTERS,
        },
        "hemispheres": hemispheres or {},
        "anatomicalAccuracy": (
            "stylized procedural macro-parcellation; not validated for "
            "clinical, scientific, or individual-subject anatomical use"
        ),
        "coordinateUnits": "meters",
        "sourceGeneratorUnits": "millimetres",
        "suggestedNeuroimagingScale": 1000.0,
        "anatomicalAxesBeforeGltfExport": {
            "x": "left/right lateral",
            "y": "posterior/anterior",
            "z": "inferior/superior",
        },
        "labelAttribute": "_REGION",
        "colorAttribute": "COLOR_0",
        "unknownLabel": 0,
        "regions": REGIONS,
        "lut": {
            "ids": [region["id"] for region in REGIONS],
            "names": dense_names,
            "colors": dense_colors,
            "maxId": 20,
        },
    }


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (
        bpy.data.meshes,
        bpy.data.curves,
        bpy.data.materials,
        bpy.data.cameras,
        bpy.data.lights,
    ):
        # Only remove orphaned datablocks. Meshes are recreated below.
        for block in list(datablocks):
            if block.users == 0:
                datablocks.remove(block)


def icosphere_topology(subdivisions: int) -> tuple[list[Vector], list[tuple[int, int, int]]]:
    """Create a temporary icosphere and copy its topology."""
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1.0)
    obj = bpy.context.active_object
    mesh = obj.data
    vertices = [vertex.co.copy() for vertex in mesh.vertices]
    faces = [tuple(poly.vertices) for poly in mesh.polygons]
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return vertices, faces


def segment_distance(y: float, z: float, points) -> float:
    """Distance in the lateral (y, z) plane to a polyline."""
    best = float("inf")
    for (ay, az), (by, bz) in zip(points, points[1:]):
        dy, dz = by - ay, bz - az
        t = clamp(((y - ay) * dy + (z - az) * dz) / (dy * dy + dz * dz))
        best = min(best, math.hypot(y - ay - t * dy, z - az - t * dz))
    return best


def base_surface(unit: Vector, side: str) -> Vector:
    """Smooth (unfolded) hemisphere in millimetres, in left-side coordinates."""
    u = unit.normalized()
    ux, uy, uz = (-u.x if side == "R" else u.x), u.y, u.z

    # Domed lateral face, flat medial wall (the longitudinal fissure).
    x = (
        -25.0 - 43.0 * (-ux)
        if ux < 0.0
        else -25.0 + 24.0 * math.tanh(2.2 * ux) / math.tanh(2.2)
    )
    y = -4.0 + (80.0 if uy >= 0.0 else 88.0) * uy
    z = 4.0 + (62.0 if uz >= 0.0 else 40.0) * uz

    # Narrower frontal and occipital poles, measured from the medial wall.
    width = 1.0 - 0.16 * smoothstep(20.0, 76.0, y) - 0.20 * smoothstep(-35.0, -92.0, y)
    x = -1.0 + (x + 1.0) * width

    low = smoothstep(0.05, 0.75, -uz)
    out = smoothstep(0.05, 0.65, -ux)
    # Temporal lobe hangs below the frontal lobe, with its pole facing forward.
    temporal = math.exp(-((y - 8.0) / 34.0) ** 2) * low * out
    z -= 17.0 * temporal
    x -= 5.0 * temporal
    # Hollow orbital surface and a raised underside at the back.
    z += 9.0 * low * math.exp(-((y - 54.0) / 24.0) ** 2)
    z += 8.0 * low * math.exp(-((y + 62.0) / 28.0) ** 2)
    return Vector((x, y, z))


# Major sulci as polylines in the anatomical (y, z) plane:
# points, depth, width (mm), compartment, sinuosity amplitude, and optional
# (mediolateral center, width) localization in mm.
# These are anatomically inspired constraints, not claims of exact anatomy.
MAJOR_SULCI = [
    # Lateral surface: the deep fissures that organize the lateral lobes.
    ([(34, -20), (12, -11), (-12, -2), (-32, 13)], 16.0, 3.8, "lateral", 1.3),  # Sylvian
    ([(17, 4), (8, 20), (7, 32), (-5, 45), (-12, 68)], 8.0, 1.8, "lateral", 2.8),  # central
    ([(31, 6), (21, 27), (19, 41), (5, 62)], 6.0, 1.6, "lateral", 2.4),  # precentral
    ([(1, 6), (-10, 28), (-13, 40), (-28, 62)], 6.0, 1.6, "lateral", 2.4),  # postcentral
    ([(34, -32), (8, -23), (-16, -15), (-40, 4)], 7.0, 1.8, "lateral", 1.8),  # superior temporal
    ([(30, -42), (4, -34), (-22, -25), (-46, -8)], 5.0, 1.5, "lateral", 2.0),  # inferior temporal
    ([(68, 25), (48, 36), (22, 45)], 5.0, 1.6, "lateral", 2.4),  # superior frontal
    ([(66, 7), (46, 13), (27, 18)], 5.0, 1.6, "lateral", 2.2),  # inferior frontal
    ([(-16, 39), (-37, 37), (-60, 26)], 6.0, 1.6, "lateral", 2.5),  # intraparietal
    ([(-43, 5), (-62, 14), (-82, 20)], 4.0, 1.5, "lateral", 2.0),  # lateral occipital
    # Medial/ventral surface: broad limbic and occipito-medial landmarks.
    ([(42, 2), (25, 14), (5, 23), (-22, 25), (-42, 18)], 7.0, 2.0, "medial", 1.5, (8.0, 10.0)),  # cingulate
    ([(-35, 42), (-52, 30), (-68, 15)], 7.0, 2.0, "medial", 1.4, (10.0, 12.0)),  # parieto-occipital
    ([(-45, 4), (-62, -2), (-82, -6)], 6.0, 1.8, "medial", 1.5, (9.0, 10.0)),  # calcarine
    ([(15, -28), (-10, -31), (-42, -28), (-70, -18)], 5.0, 1.8, "ventral", 1.8, (18.0, 7.0)),  # collateral
    ([(66, -24), (48, -25), (28, -21)], 4.0, 1.5, "ventral", 1.4, (14.0, 6.0)),  # olfactory
    ([(2, -30), (-20, -33), (-48, -28), (-72, -18)], 4.5, 1.7, "ventral", 2.0, (32.0, 9.0)),  # fusiform/occipitotemporal
]


def major_sulci(base: Vector) -> tuple[float, float]:
    """Return (depth in mm, guide weight) for the named sulci at a point."""
    lateral_extent = max(0.0, -base.x)
    lateral = smoothstep(10.0, 34.0, lateral_extent)
    medial = smoothstep(-24.0, -8.0, base.x)
    ventral = (
        (1.0 - smoothstep(-6.0, 8.0, base.z))
        * smoothstep(4.0, 12.0, lateral_extent)
        * (1.0 - smoothstep(60.0, 68.0, lateral_extent))
    )
    weights = {"lateral": lateral, "medial": medial, "ventral": ventral}
    y = base.y + 2.5 * math.sin(base.z * 0.17)
    z = base.z + 2.0 * math.sin(base.y * 0.15)
    depth = guide = 0.0
    for index, entry in enumerate(MAJOR_SULCI):
        points, deep, width, compartment, sinuosity = entry[:5]
        x_center = x_width = None
        if len(entry) > 5:
            x_center, x_width = entry[5]
        weight = weights[compartment]
        if x_center is not None:
            weight *= math.exp(-((lateral_extent - x_center) / x_width) ** 2)
        # A sulcus is not extruded perfectly straight along the cortical sheet.
        # Low-frequency mediolateral phase shifts make each named groove snake
        # gently while preserving continuity and deterministic reproducibility.
        ys = y + sinuosity * math.sin(lateral_extent * 0.065 + index * 1.37)
        zs = z + 0.55 * sinuosity * math.sin(lateral_extent * 0.052 + index * 2.11)
        d = segment_distance(ys, zs, points)
        depth = max(depth, weight * deep * math.exp(-(d / width) ** 2))
        guide = max(guide, weight * math.exp(-(d / 2.5) ** 2))
    return depth, guide


def surface_normal(unit: Vector, side: str) -> Vector:
    u = unit.normalized()
    t1 = u.orthogonal().normalized()
    t2 = u.cross(t1)
    e = 0.01
    normal = (base_surface(u + t1 * e, side) - base_surface(u - t1 * e, side)).cross(
        base_surface(u + t2 * e, side) - base_surface(u - t2 * e, side)
    ).normalized()
    if normal.dot(base_surface(u, side) - Vector((-25.0, -4.0, 4.0))) < 0.0:
        normal.negate()
    return normal


def gyral_pattern(count: int, faces, guide, seed: int):
    """Grow an evenly spaced labyrinth on the mesh (positive = gyrus).

    Repeated difference-of-smoothings on seeded noise selects one wavelength.
    Holding the named sulci negative makes neighbouring folds run beside them.
    """
    f = np.array(faces)
    edges = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    src, dst = edges[:, 0], edges[:, 1]
    degree = np.bincount(src, minlength=count)

    def smooth(values, passes):
        for _ in range(passes):
            mean = np.bincount(src, weights=values[dst], minlength=count) / degree
            values = 0.5 * values + 0.5 * mean
        return values

    guide = np.array(guide)
    h = np.random.RandomState(seed).uniform(-1.0, 1.0, count)
    for _ in range(22):
        near = smooth(h, 18)
        band = near - smooth(near, 55)
        h = np.tanh(1.6 * band / band.std())
        h = h * (1.0 - guide) - guide
    return smooth(h, 13)


def mix(a: float, b: float, amount: float) -> float:
    return a * (1.0 - amount) + b * amount


def posterior_weight(y: float) -> float:
    return 1.0 - smoothstep(-80.0, -30.0, y)


def apply_petalia(base: Vector, side: str) -> Vector:
    """Apply subtle frontal/occipital torque instead of perfect mirror symmetry.

    The right frontal pole is slightly more anterior and wider; the left
    occipital pole is slightly more posterior and wider. These offsets are only
    1–2 mm, enough to avoid an artificial mirrored silhouette without changing
    the macroscopic coordinate frame.
    """
    anterior = smoothstep(20.0, 70.0, base.y)
    posterior = posterior_weight(base.y)
    lateral = smoothstep(10.0, 45.0, -base.x)
    shaped = base.copy()
    if side == "R":
        shaped.y += 1.4 * anterior - 0.4 * posterior
        shaped.x -= 0.7 * anterior * lateral
    else:
        shaped.y += 0.4 * anterior - 1.4 * posterior
        shaped.x -= 0.5 * posterior * lateral
    return shaped


def oriented_secondary_field(base: Vector, h: float) -> float:
    """Bias the mesh labyrinth toward regionally plausible fold orientations.

    The intrinsic reaction/diffusion-like pattern is organic, but isotropic.
    Real cortex has broadly anterior–posterior temporal folds, oblique dorsal
    frontal/parietal folds, and more irregular occipital folds. Low-amplitude
    analytic waves steer the intrinsic pattern without turning it into a
    regular striped texture.
    """
    lateral = smoothstep(14.0, 34.0, -base.x)
    inferior = 1.0 - smoothstep(-8.0, 8.0, base.z)
    temporal = math.exp(-((base.y - 6.0) / 42.0) ** 2) * inferior * lateral
    dorsal = smoothstep(8.0, 28.0, base.z) * lateral
    frontal = smoothstep(12.0, 55.0, base.y)
    posterior = posterior_weight(base.y) * lateral
    ventral = (1.0 - smoothstep(-12.0, 2.0, base.z)) * lateral
    orbital = (
        ventral
        * math.exp(-((base.y - 48.0) / 28.0) ** 2)
        * smoothstep(18.0, 34.0, base.y)
    )
    anterior_pole = smoothstep(48.0, 76.0, base.y)
    posterior_pole = 1.0 - smoothstep(-92.0, -58.0, base.y)
    orientation_fade = 1.0 - 0.65 * max(anterior_pole, posterior_pole)

    temporal_wave = 0.72 * math.sin(
        base.z * 0.31 + base.y * 0.045 + 1.25 * math.sin(base.y * 0.045)
    ) + 0.28 * math.sin(
        base.z * 0.20
        - base.y * 0.025
        + 1.40 * math.sin(base.y * 0.031 + 1.7)
    )
    dorsal_wave = 0.72 * math.sin(
        (base.z + 0.28 * base.y) * 0.26
        + 1.5 * math.sin(base.y * 0.037)
        + 0.8 * math.sin((-base.x + base.z) * 0.05)
        + 1.1 * math.sin(base.x * 0.075 + base.y * 0.025)
    ) + 0.28 * math.sin(
        (base.z + 0.16 * base.y) * 0.17
        + 1.6 * math.sin(base.y * 0.027 - 0.6)
        + 0.7 * math.sin((-base.x - base.z) * 0.043)
    )
    occipital_wave = math.sin(
        (base.z - 0.42 * base.y) * 0.34 + 1.7 * math.sin(base.y * 0.060)
    )
    # On the ventral surface z is nearly constant, so z-based waves cannot
    # express the long anterior-posterior fusiform/inferior-temporal folds.
    # Phase in mediolateral x creates those grooves in inferior views, while a
    # weaker crossing orbital component breaks the orbitofrontal surface into
    # the irregular H-like pattern seen in real cortex.
    ventral_wave = math.sin(
        (-base.x) * 0.28
        + base.y * 0.035
        + 1.2 * math.sin(base.y * 0.041)
        + 0.6 * math.sin((base.y + base.x) * 0.047)
    )
    orbital_wave = math.sin(
        base.y * 0.27 + 0.9 * math.sin((-base.x) * 0.11)
    )
    # Medial cortex folds broadly radially around the cingulate/limbic arc.
    # The integer angular frequency keeps the pattern continuous across the
    # atan2 branch; low-frequency phase noise prevents perfectly regular spokes.
    medial_wall = smoothstep(-24.0, -8.0, base.x)
    theta = math.atan2(base.z - 2.0, base.y + 2.0)
    radial_distance = math.hypot(base.z - 2.0, base.y + 2.0)
    radial_envelope = smoothstep(12.0, 28.0, radial_distance) * (
        1.0 - smoothstep(58.0, 78.0, radial_distance)
    )
    medial_wave = math.sin(
        theta * 12.0
        + 1.0 * math.sin(base.y * 0.029)
        + 0.6 * math.sin(base.z * 0.043)
    )

    field = h
    field = mix(
        field,
        dorsal_wave,
        orientation_fade * min(0.34, 0.22 * dorsal + 0.11 * frontal * dorsal),
    )
    field = mix(field, temporal_wave, orientation_fade * 0.42 * temporal)
    field = mix(field, ventral_wave, orientation_fade * 0.29 * ventral)
    field = mix(field, orbital_wave, orientation_fade * 0.14 * orbital)
    field = mix(field, occipital_wave, orientation_fade * 0.28 * posterior)
    field = mix(field, medial_wave, 0.22 * medial_wall * radial_envelope)
    return max(-1.0, min(1.0, field))


def deform_hemisphere(units, faces, side: str) -> list[Vector]:
    """Map unit-sphere vertices to a folded cortical hemisphere (metres)."""
    bases = [apply_petalia(base_surface(u, side), side) for u in units]
    named = [major_sulci(base) for base in bases]
    seed = 20 if side == "L" else 21
    primary = np.array(
        gyral_pattern(len(units), faces, [guide for _, guide in named], seed=seed)
    )
    alternate = np.array(
        gyral_pattern(len(units), faces, [guide for _, guide in named], seed=seed + 100)
    )
    # Interfere two independently seeded labyrinths with a smooth regional
    # weight. Zero-level interference creates the branching, merging, and
    # variable spacing seen in real secondary folds while both fields continue
    # to respect the named-sulcus guide constraints.
    regional_mix = np.array(
        [
            0.18
            + 0.20
            * (
                0.5
                + 0.5
                * math.sin(
                    base.y * 0.023
                    - base.z * 0.019
                    + 0.8 * math.sin((base.y + base.z) * 0.011)
                )
            )
            for base in bases
        ]
    )
    pattern = primary * (1.0 - regional_mix) + alternate * regional_mix
    scale = float(np.std(primary) / max(float(np.std(pattern)), 1e-6))
    pattern = np.clip(pattern * scale, -1.0, 1.0)

    positions = []
    for unit, base, (named_depth, _), h in zip(units, bases, named, pattern):
        h = oriented_secondary_field(base, float(h))
        # Negative field values carve sulci; positive values gently inflate
        # gyral crowns. The base surface therefore behaves like a mean cortical
        # surface instead of the outermost gyral envelope.
        fold = smoothstep(0.55, -0.85, h)
        crown = smoothstep(0.08, 0.62, h)
        medial = smoothstep(-14.0, -4.0, base.x)
        inferior = 1.0 - smoothstep(-12.0, 4.0, base.z)
        posterior = posterior_weight(base.y)
        lateral = smoothstep(10.0, 34.0, -base.x)
        anterior_pole = smoothstep(48.0, 76.0, base.y)
        posterior_pole = 1.0 - smoothstep(-92.0, -58.0, base.y)
        pole = max(anterior_pole, posterior_pole)

        variation = (
            0.92
            + 0.16 * math.sin(base.y * 0.031 + base.z * 0.047)
            + 0.06 * math.sin((base.y - base.z) * 0.071)
        )
        # Real secondary sulci terminate, fade, and reappear rather than
        # continuing as complete fingerprint-like ridges. Broad smooth noise
        # modulates relief locally; because it is multiplicative and low
        # frequency, groove endings taper instead of popping in or out.
        patch_noise = 0.65 * value_noise(
            -base.x, base.y, base.z, 42.0, 71 if side == "L" else 72
        ) + 0.35 * value_noise(
            -base.x, base.y, base.z, 25.0, 73 if side == "L" else 74
        )
        patchiness = 0.18 + 0.82 * smoothstep(-0.42, 0.20, patch_noise)
        secondary_strength = (
            (6.0 + 0.7 * posterior + 0.3 * inferior)
            * (1.0 - 0.84 * medial)
            * (1.0 - 0.28 * pole)
        )
        secondary_depth = (
            max(0.0, secondary_strength) * fold ** 1.85 * variation
        )
        crown_strength = (
            2.80
            * (1.0 - 0.80 * medial)
            * (1.0 - 0.15 * pole)
            * (0.75 + 0.25 * lateral)
        )
        depth = max(secondary_depth * patchiness, named_depth)
        crown_modulation = 0.62 + 0.38 * patchiness
        position = base + surface_normal(unit, side) * (
            crown_strength * crown * crown_modulation - depth
        )
        if side == "R":
            position.x = -position.x
        positions.append(position * 0.001)
    return positions


def enforce_connected_territories(labels: list[int], faces) -> tuple[list[int], int]:
    """Reassign small label islands so every macro-region is one connected patch.

    Noise-warped nearest-centroid classifiers can otherwise create tiny isolated
    vertices or peninsulas across the folded shell. A component that is detached
    from its label's largest component is assigned to the neighbouring label that
    occurs most often around it. Because the component itself is connected and
    touches that neighbouring territory, this preserves connectivity instead of
    merely smoothing labels away at random.
    """
    adjacency = [set() for _ in labels]
    for a, b, c in faces:
        adjacency[a].update((b, c))
        adjacency[b].update((a, c))
        adjacency[c].update((a, b))

    cleaned = list(labels)
    reassigned = 0
    for label in sorted(set(labels)):
        members = {index for index, value in enumerate(cleaned) if value == label}
        if not members:
            continue
        components = []
        seen = set()
        for seed in sorted(members):
            if seed in seen:
                continue
            stack = [seed]
            seen.add(seed)
            component = []
            while stack:
                vertex = stack.pop()
                component.append(vertex)
                for neighbour in adjacency[vertex]:
                    if neighbour in members and neighbour not in seen:
                        seen.add(neighbour)
                        stack.append(neighbour)
            components.append(component)
        if len(components) == 1:
            continue
        components.sort(key=len, reverse=True)
        for component in components[1:]:
            component_set = set(component)
            neighbour_votes: dict[int, int] = {}
            for vertex in component:
                for neighbour in adjacency[vertex]:
                    neighbour_label = cleaned[neighbour]
                    if neighbour_label != label:
                        neighbour_votes[neighbour_label] = neighbour_votes.get(neighbour_label, 0) + 1
            if not neighbour_votes:
                continue
            replacement = max(
                sorted(neighbour_votes),
                key=lambda candidate: neighbour_votes[candidate],
            )
            for vertex in component:
                cleaned[vertex] = replacement
            reassigned += len(component_set)
    return cleaned, reassigned


def snap_to_borders(units, faces, side: str):
    """Slide vertices onto region borders so that borders are not stair-stepped."""

    def label(u: Vector) -> int:
        return classify_region(base_surface(u, "L") * 0.001, hemisphere=side)

    labels, reassigned = enforce_connected_territories(
        [label(u) for u in units], faces
    )
    snapped = [u.copy() for u in units]
    moved = set()
    edges = sorted({tuple(sorted((f[i], f[i - 1]))) for f in faces for i in range(3)})
    for a, b in edges:
        if labels[a] == labels[b] or a in moved or b in moved:
            continue
        lo, hi = 0.0, 1.0
        for _ in range(8):
            mid = (lo + hi) / 2.0
            if label(units[a].lerp(units[b], mid).normalized()) == labels[a]:
                lo = mid
            else:
                hi = mid
        v, t = (a, lo) if lo < 0.5 else (b, hi)
        snapped[v] = units[a].lerp(units[b], t).normalized()
        moved.add(v)
    return snapped, labels, reassigned


def lattice_hash(ix: int, iy: int, iz: int, seed: int) -> float:
    """Deterministic unsigned-integer lattice hash in the closed range [0, 1]."""
    n = (
        ix * 374761393
        + iy * 668265263
        + iz * 1442695041
        + seed * 1013904223
    ) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n ^= n >> 16
    return (n & 0xFFFFFFFF) / 0xFFFFFFFF


def value_noise(x: float, y: float, z: float, scale: float, seed: int) -> float:
    """Smooth deterministic 3D value noise in approximately [-1, 1]."""
    x /= scale
    y /= scale
    z /= scale
    x0, y0, z0 = math.floor(x), math.floor(y), math.floor(z)
    tx, ty, tz = x - x0, y - y0, z - z0
    tx = tx * tx * (3.0 - 2.0 * tx)
    ty = ty * ty * (3.0 - 2.0 * ty)
    tz = tz * tz * (3.0 - 2.0 * tz)

    value = 0.0
    for dz in (0, 1):
        zweight = tz if dz else 1.0 - tz
        for dy in (0, 1):
            yweight = ty if dy else 1.0 - ty
            for dx in (0, 1):
                xweight = tx if dx else 1.0 - tx
                value += (
                    lattice_hash(x0 + dx, y0 + dy, z0 + dz, seed)
                    * xweight
                    * yweight
                    * zweight
                )
    return value * 2.0 - 1.0


REGION_CENTERS = [
    (20.0, 78.0, 5.0),    # frontal_pole
    (44.0, 42.0, 28.0),   # dorsolateral_frontal
    (25.0, 48.0, -24.0),  # orbitofrontal
    (45.0, 0.0, 32.0),    # sensorimotor
    (35.0, -38.0, 38.0),  # superior_parietal
    (55.0, -35.0, 8.0),   # inferior_parietal
    (20.0, -78.0, 5.0),   # occipital
    (56.0, 5.0, -5.0),    # superior_temporal
    (48.0, -8.0, -32.0),  # inferior_temporal
    (8.0, -5.0, 10.0),    # medial_cortical
]

# Larger scales enlarge a center's nearest-neighbour territory. Equal-radius
# Voronoi territories cannot reproduce the markedly different sizes of cortical
# macro-regions. These values were tuned against the vertex-share distribution
# of the Visible Human/Allen cortical gyri in references/, while keeping the
# centers themselves in anatomically plausible locations.
REGION_TERRITORY_SCALES = [
    0.44,   # frontal_pole: small anterior cap
    1.232,  # dorsolateral_frontal: large superior/middle/inferior frontal territory
    0.686,  # orbitofrontal
    1.393,  # sensorimotor: precentral, postcentral, and paracentral continuation
    1.1025, # superior_parietal
    1.015,  # inferior_parietal
    0.811,  # occipital
    1.1307, # superior_temporal
    0.9795, # inferior_temporal
    0.711,  # medial_cortical
]

REFERENCE_VERTEX_SHARES = {
    "frontal_pole": 2.3,
    "dorsolateral_frontal": 22.9,
    "orbitofrontal": 5.6,
    "sensorimotor": 13.4,
    "superior_parietal": 9.9,
    "inferior_parietal": 6.5,
    "occipital": 14.6,
    "superior_temporal": 5.2,
    "inferior_temporal": 11.7,
    "medial_cortical": 8.0,
}


def classify_region(position: Vector, hemisphere: str = "L") -> int:
    """Classify a metre-scale vertex into a bilateral macro-region index 0..9.

    Regions are nearest-neighbour territories around hand-placed macroscopic
    centers in (lateral magnitude, anterior, superior) space. Low-frequency
    warps make the boundaries organic. Small hemisphere-specific components
    prevent the implausible exactly mirror-symmetric parcel areas produced by a
    single shared classifier while preserving contiguous homologous territories.
    """
    x = abs(position.x * 1000.0)
    y = position.y * 1000.0
    z = position.z * 1000.0

    xw = x + 2.5 * math.sin(y * 0.040) + 1.8 * math.sin(z * 0.060)
    yw = y + 5.0 * math.sin(z * 0.052) + 2.8 * math.sin(x * 0.071)
    zw = z + 4.0 * math.sin(y * 0.041) + 2.0 * math.sin(x * 0.057)

    # Central, precentral, and postcentral boundaries run obliquely posterior
    # as they ascend the dorsal convexity. Shearing the anterior coordinate in
    # dorsal cortex makes the nearest-center territories follow that broad
    # anatomical direction instead of forming coronal planar partitions.
    dorsal = smoothstep(0.0, 18.0, z)
    yw += 0.38 * zw * dorsal

    # Anatomical parcel borders are not planes or low-order sinusoids. Add two
    # octaves of smooth deterministic value noise so boundaries meander across
    # the cortical surface while remaining continuous and reproducible.
    xw += 2.6 * value_noise(x, y, z, 38.0, 11) + 1.2 * value_noise(
        x, y, z, 19.0, 12
    )
    yw += 3.8 * value_noise(x, y, z, 42.0, 21) + 1.7 * value_noise(
        x, y, z, 21.0, 22
    )
    zw += 3.2 * value_noise(x, y, z, 40.0, 31) + 1.4 * value_noise(
        x, y, z, 20.0, 32
    )
    if hemisphere == "R":
        xw += 1.6 * math.sin(y * 0.061 + 1.1)
        yw += 2.2 * math.sin(z * 0.049 + 0.7)
        zw += 1.4 * math.sin(x * 0.055 + 1.9)
    else:
        xw += 1.2 * math.sin(y * 0.052 - 0.8)
        yw += 1.6 * math.sin(z * 0.061 - 1.4)
        zw += 1.1 * math.sin(x * 0.047 + 0.3)

    best_index = 0
    best_distance = float("inf")
    for index, (cx, cy, cz) in enumerate(REGION_CENTERS):
        # x extent is narrower than the anterior/posterior extent, so each
        # axis gets its own weight. Region scales then account for the very
        # different sizes of anatomical macro-territories. Larger scales make
        # normalized distances smaller and therefore enlarge the territory.
        scale = REGION_TERRITORY_SCALES[index]
        dx = (xw - cx) / (22.0 * scale)
        dy = (yw - cy) / (29.0 * scale)
        dz = (zw - cz) / (23.0 * scale)
        distance = dx * dx + dy * dy + dz * dz
        if distance < best_distance:
            best_distance = distance
            best_index = index
    return best_index


def create_material() -> bpy.types.Material:
    material = bpy.data.materials.new("brainthree20_vertex_color")
    if material.node_tree is None:
        material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    vertex_color = nodes.new("ShaderNodeVertexColor")
    vertex_color.layer_name = "AtlasColor"
    principled = nodes.get("Principled BSDF")
    principled.inputs["Roughness"].default_value = 0.72
    principled.inputs["Metallic"].default_value = 0.0
    links.new(vertex_color.outputs["Color"], principled.inputs["Base Color"])
    return material


def nonadjacent_overlap_count(positions, faces) -> int:
    tree = BVHTree.FromPolygons(positions, faces, all_triangles=True)
    return sum(
        1 for i, j in tree.overlap(tree) if not set(faces[i]) & set(faces[j])
    )


def mesh_neighbours(count: int, faces) -> list[list[int]]:
    neighbours = [set() for _ in range(count)]
    for a, b, c in faces:
        neighbours[a].update((b, c))
        neighbours[b].update((a, c))
        neighbours[c].update((a, b))
    return [sorted(n) for n in neighbours]


def taubin_smooth(
    positions,
    faces,
    passes: int = 2,
    shrink: float = 0.50,
    inflate: float = -0.53,
):
    """Volume-preserving smoothing for mesh-resolution ribbing artifacts.

    The signed fold displacement is intentionally high frequency, but the
    icosphere samples it close to the sulcal width. A standard Taubin pair
    (shrink then slightly stronger inflate) suppresses staircase-like high
    frequencies while largely preserving broad lobe shape and sulcal depth.
    """
    neighbours = mesh_neighbours(len(positions), faces)
    for _ in range(passes):
        for factor in (shrink, inflate):
            offsets = []
            for index, position in enumerate(positions):
                centroid = sum((positions[n] for n in neighbours[index]), Vector()) / len(
                    neighbours[index]
                )
                offsets.append((centroid - position) * factor)
            for index, offset in enumerate(offsets):
                positions[index] = positions[index] + offset
    return positions, {
        "taubinPasses": passes,
        "taubinShrink": shrink,
        "taubinInflate": inflate,
    }


def relax_intersections(positions, faces, passes: int = 40):
    """Locally smooth tight folds that pass through each other.

    Returns the positions plus machine-checkable quality statistics so the GLB
    metadata and validator can prove that the exported surface is intersection
    free, rather than assuming the fixed iteration count was enough.
    """
    neighbours = mesh_neighbours(len(positions), faces)

    smoothing_iterations = 0
    for iteration in range(passes):
        tree = BVHTree.FromPolygons(positions, faces, all_triangles=True)
        bad = set()
        for i, j in tree.overlap(tree):
            if not set(faces[i]) & set(faces[j]):
                bad.update(faces[i] + faces[j])
        if not bad:
            return positions, {
                "smoothingIterations": smoothing_iterations,
                "remainingNonAdjacentOverlaps": 0,
            }
        smoothing_iterations = iteration + 1
        bad.update(n for v in list(bad) for n in neighbours[v])
        moved = {
            v: positions[v].lerp(
                sum((positions[n] for n in neighbours[v]), Vector()) / len(neighbours[v]),
                0.5,
            )
            for v in sorted(bad)
        }
        for v, position in moved.items():
            positions[v] = position

    return positions, {
        "smoothingIterations": smoothing_iterations,
        "remainingNonAdjacentOverlaps": nonadjacent_overlap_count(positions, faces),
    }


def create_hemisphere(
    name: str,
    side: str,
    topology_vertices: list[Vector],
    topology_faces: list[tuple[int, int, int]],
    material: bpy.types.Material,
) -> tuple[bpy.types.Object, dict[int, int]]:
    # Keep the icosphere winding on both sides. The deformation/export chain
    # already produces outward-facing normals; reversing the right shell turns
    # its exported normals inward.
    faces = topology_faces
    # Both sides share the icosphere topology but use hemisphere-specific classifiers.
    units, base_labels, territory_reassigned = snap_to_borders(
        topology_vertices, faces, side
    )
    positions, surface_smoothing = taubin_smooth(
        deform_hemisphere(units, faces, side), faces
    )
    positions, relaxation = relax_intersections(positions, faces)
    relaxation.update(surface_smoothing)

    offset = 0 if side == "L" else 10
    labels = [offset + base_label + 1 for base_label in base_labels]

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in positions], [], faces)
    mesh.update()

    region_attr = mesh.attributes.new("_REGION", "INT", "POINT")
    for index, label in enumerate(labels):
        region_attr.data[index].value = label

    color_attr = mesh.color_attributes.new("AtlasColor", "FLOAT_COLOR", "POINT")
    for index, label in enumerate(labels):
        color = REGION_BY_ID[label]["color"]
        color_attr.data[index].color = (*color, 1.0)

    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.materials.append(material)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj["hemisphere"] = side
    obj["atlas"] = ATLAS_ID
    obj["labelAttribute"] = "_REGION"
    obj["colorAttribute"] = "COLOR_0"
    obj["vertexCount"] = len(positions)
    obj["regionIdRange"] = [offset + 1, offset + 10]

    counts: dict[int, int] = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1

    def bounds(axis: int) -> list[float]:
        values = [position[axis] * 1000.0 for position in positions]
        return [round(min(values), 3), round(max(values), 3)]

    surface_area_mm2 = sum(
        (positions[b] - positions[a]).cross(positions[c] - positions[a]).length
        * 0.5
        * 1_000_000.0
        for a, b, c in faces
    )

    stats = {
        "node": name,
        "vertexCount": len(positions),
        "faceCount": len(faces),
        "surfaceAreaSquareMillimetres": round(surface_area_mm2, 1),
        "territoryReassignedVertices": territory_reassigned,
        "labelRange": [offset + 1, offset + 10],
        "regionVertexCounts": {str(label): counts[label] for label in sorted(counts)},
        "boundsMillimetres": {
            "x": bounds(0),
            "y": bounds(1),
            "z": bounds(2),
        },
        "geometry": relaxation,
    }
    return obj, counts, stats


def create_metadata_root(
    objects: list[bpy.types.Object],
    hemisphere_stats: dict,
    subdivisions: int,
) -> bpy.types.Object:
    root = bpy.data.objects.new("Brainthree20Atlas", None)
    bpy.context.collection.objects.link(root)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.025

    metadata = atlas_metadata(hemisphere_stats, subdivisions)
    root["atlas"] = ATLAS_ID
    root["atlasVersion"] = ATLAS_VERSION
    root["generator"] = GENERATOR
    root["kind"] = metadata["kind"]
    root["license"] = metadata["license"]
    root["coordinateUnits"] = metadata["coordinateUnits"]
    root["suggestedNeuroimagingScale"] = metadata["suggestedNeuroimagingScale"]
    root["labelAttribute"] = metadata["labelAttribute"]
    root["colorAttribute"] = metadata["colorAttribute"]
    root["anatomicalAccuracy"] = metadata["anatomicalAccuracy"]
    root["atlasJson"] = json.dumps(metadata, separators=(",", ":"))

    for obj in objects:
        obj.parent = root
    return root


def export_glb(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_extras=True,
        export_attributes=True,
        export_yup=True,
    )


def add_preview_scene() -> None:
    scene = bpy.context.scene
    try:
        scene.render.engine = "BLENDER_EEVEE"
    except Exception:
        scene.render.engine = "BLENDER_WORKBENCH"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 700
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    scene.world.color = (0.025, 0.025, 0.035)

    bpy.ops.object.camera_add(location=(-0.44, 0.13, 0.09))
    camera = bpy.context.active_object
    target = Vector((0.0, -0.004, 0.004))
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 58
    scene.camera = camera

    for location, energy, size in (
        ((-0.24, 0.20, 0.36), 2.6, 0.12),
        ((-0.34, -0.22, 0.02), 0.45, 0.40),
        ((0.10, -0.30, 0.22), 1.8, 0.20),
    ):
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.active_object
        light.data.energy = energy
        light.data.shape = "DISK"
        light.data.size = size
        light.rotation_euler = (target - light.location).to_track_quat("-Z", "Y").to_euler()


def render_preview(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    add_preview_scene()
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    default_out = (
        Path(__file__).resolve().parents[1]
        / "atlases/brainthree20.glb"
    )
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=default_out, help="output GLB path")
    parser.add_argument("--preview", type=Path, default=None, help="optional PNG preview path")
    parser.add_argument("--subdivisions", type=int, default=7, choices=range(2, 8), help="icosphere subdivision level")
    parser.add_argument("--save-blend", type=Path, default=None, help="optional source .blend path")
    return parser.parse_args(argv)


def main() -> None:
    args = parse_args()
    clear_scene()

    topology_vertices, topology_faces = icosphere_topology(args.subdivisions)
    material = create_material()
    left, left_counts, left_stats = create_hemisphere(
        "Hemisphere_L", "L", topology_vertices, topology_faces, material
    )
    right, right_counts, right_stats = create_hemisphere(
        "Hemisphere_R", "R", topology_vertices, topology_faces, material
    )
    root = create_metadata_root(
        [left, right],
        {"L": left_stats, "R": right_stats},
        args.subdivisions,
    )

    # Keep only the atlas hierarchy in the exported artifact.
    for obj in list(bpy.context.scene.objects):
        if obj not in {root, left, right}:
            bpy.data.objects.remove(obj, do_unlink=True)

    if args.save_blend:
        args.save_blend.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(args.save_blend))

    export_glb(args.out)

    print("\nbrainthree20 generation complete")
    print(f"  glb: {args.out}")
    print(f"  vertices/hemisphere: {len(topology_vertices)}")
    print(f"  faces/hemisphere: {len(topology_faces)}")
    for hemi, counts in (("L", left_counts), ("R", right_counts)):
        print(f"  {hemi} region vertex counts:")
        for label in sorted(counts):
            name = REGION_BY_ID[label]["name"]
            print(f"    {label:2d} {name}: {counts[label]}")

    if args.preview:
        render_preview(args.preview)
        print(f"  preview: {args.preview}")


if __name__ == "__main__":
    main()
