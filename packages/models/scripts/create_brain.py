#!/usr/bin/env python3
"""Create the sex-averaged multimodal whole-brain atlas.

The generator reads the two local Visible Human/Allen reference GLBs, verifies
that corresponding male/female structures share topology, averages their vertex
positions, recenters them into the same glTF-oriented anatomical frame used by
the cortical surface pipeline, and writes a structured multi-mesh GLB. Geometry is therefore
reference-derived rather than procedurally invented; the atlas metadata keeps
that provenance explicit.

The atlas contains 141 bilateral base structures. Exported labels are 1..141
for left structures, 142..282 for right structures, and 283 for the midline
optic chiasm.
"""

from __future__ import annotations

import argparse
import colorsys
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

# Reuse the dependency-free GLB reader in this repository. Blender is not
# required for this model because the references are already GLB containers.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_models import accessor_values, read_glb, vector_rows  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_FEMALE = ROOT / "references" / "3d-vh-f-allen-brain.glb"
DEFAULT_MALE = ROOT / "references" / "3d-vh-m-allen-brain.glb"
DEFAULT_OUT = ROOT / "atlases" / "brain.glb"

ATLAS_ID = "brain"
ATLAS_VERSION = "0.0.1"
SCHEMA = "brain.three.js/glb-multimodal-atlas"
SCHEMA_VERSION = 1
GENERATOR = "brain.three.js/packages/models/scripts/create_brain.py"
BILATERAL_COUNT = 141
MIDLINE_LABEL = 283

REFERENCE_SOURCES = {
    "3d-vh-f-allen-brain.glb": {
        "title": "3D Reference Organ for Brain, Female v1.3",
        "creators": ["Kristen Browne", "Heidi Schlehlein"],
        "publisher": "HuBMAP / Human Reference Atlas",
        "year": 2023,
        "doi": "https://doi.org/10.48539/HBM425.NDKM.969",
        "url": "https://cdn.humanatlas.io/hra-releases/v2.0/models/3d-vh-f-allen-brain.glb",
        "sha256": "c5711a1a8bc62ca930b8bcf076def15315c11f5ad9bc7901e51f698406d38dbc",
    },
    "3d-vh-m-allen-brain.glb": {
        "title": "3D Reference Organ for Brain, Male v1.3",
        "creators": ["Kristen Browne", "Heidi Schlehlein"],
        "publisher": "HuBMAP / Human Reference Atlas",
        "year": 2023,
        "doi": "https://doi.org/10.48539/HBM929.XKCL.339",
        "url": "https://cdn.humanatlas.io/hra-releases/v2.0/models/3d-vh-m-allen-brain.glb",
        "sha256": "2b9ad5b53e40e9f0936da74f7be38d2eed15604e26358c3870a0ea13499b9a35",
    },
}
CC_BY_4_URL = "https://creativecommons.org/licenses/by/4.0/"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_reference_source(path: Path) -> dict:
    source = REFERENCE_SOURCES.get(path.name)
    require(source is not None, f"unrecognized reference GLB: {path}")
    require(path.is_file(), f"missing reference GLB: {path}; run scripts/fetch_references.py")
    actual = sha256_file(path)
    require(
        actual == source["sha256"],
        f"{path.name} sha256 mismatch: expected {source['sha256']}, got {actual}; "
        "fetch the pinned Human Reference Atlas artifact with scripts/fetch_references.py",
    )
    return source


def require(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(message)


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def norm3(a):
    length = math.sqrt(dot(a, a))
    if length < 1e-12:
        return (0.0, 1.0, 0.0)
    return (a[0] / length, a[1] / length, a[2] / length)


def rows(values, width=3):
    return [tuple(values[i : i + width]) for i in range(0, len(values), width)]


def structure_key(node_name: str) -> tuple[str, str] | None:
    if node_name.startswith("Allen_") and node_name.endswith("_L"):
        return (node_name.removeprefix("Allen_").removesuffix("_L"), "L")
    if node_name.startswith("Allen_") and node_name.endswith("_R"):
        return (node_name.removeprefix("Allen_").removesuffix("_R"), "R")
    if "optic_chiasm" in node_name:
        return ("optic_chiasm", "M")
    return None


def primitive_geometry(document, binary, node):
    primitive = document["meshes"][node["mesh"]]["primitives"][0]
    positions = rows(accessor_values(document, binary, primitive["attributes"]["POSITION"])["values"])
    indices = [int(value) for value in accessor_values(document, binary, primitive["indices"])["values"]]
    faces = [tuple(indices[i : i + 3]) for i in range(0, len(indices), 3)]
    return positions, faces


def load_reference(path: Path):
    document, binary = read_glb(path)
    structures = {}
    for node in document.get("nodes", []):
        if "mesh" not in node:
            continue
        parsed = structure_key(str(node.get("name", "")))
        if parsed is None:
            continue
        key, side = parsed
        positions, faces = primitive_geometry(document, binary, node)
        structures[(key, side)] = {
            "positions": positions,
            "faces": faces,
            "extras": dict(node.get("extras", {})),
            "sourceName": node.get("name", key),
        }
    return structures


def classify_system(base: str) -> str:
    """Coarse anatomical system used for color grouping and modality filtering."""
    lowered = base.lower()
    if any(
        token in lowered
        for token in (
            "ventricle",
            "cerebral_aqueduct",
            "central_canal",
        )
    ):
        return "ventricular"
    if any(
        token in lowered
        for token in (
            "white_matter",
            "corpus_callosum",
            "anterior_commissure",
            "fornix",
            "optic_tract",
            "optic_radiation",
            "optic_chiasm",
            "mammillothalamic_tract",
            "cerebral_peduncle",
            "cerebellar_peduncle",
        )
    ):
        return "white_matter_tract"
    if "cerebell" in lowered:
        return "cerebellar"
    if any(
        token in lowered
        for token in (
            "pons",
            "medulla",
            "midbrain",
            "colliculus",
            "pretectal",
            "red_nucleus",
            "substantia_nigra",
        )
    ):
        return "brainstem"
    if any(
        token in lowered
        for token in (
            "gyrus",
            "lobule",
            "isthmus",
            "parolfactory",
            "cortex",
            "pole",
            "cuneus",
            "precuneus",
            "operculum",
            "planum",
            "piriform",
            "limen_insula",
            "paracingulate",
        )
    ):
        return "cortical"
    if any(
        token in lowered
        for token in (
            "thalamus",
            "geniculate",
            "pulvinar",
            "zona_incerta",
            "habenular",
            "pineal",
        )
    ):
        return "thalamic"
    return "subcortical"


def structure_color(index: int, side: str, system: str) -> tuple[float, float, float]:
    if side == "M":
        return (0.82, 0.76, 0.28)
    # Golden-ratio hue spacing gives deterministic categorical separation.
    hue = (index * 0.6180339887498949) % 1.0
    system_value = {
        "cortical": 0.78,
        "subcortical": 0.72,
        "thalamic": 0.82,
        "cerebellar": 0.70,
        "brainstem": 0.66,
        "white_matter_tract": 0.62,
        "ventricular": 0.88,
    }.get(system, 0.74)
    saturation = 0.66 if side == "L" else 0.52
    value = system_value if side == "L" else min(1.0, system_value + 0.10)
    return tuple(round(c, 6) for c in colorsys.hsv_to_rgb(hue, saturation, value))


def compute_normals(positions, faces):
    accum = [[0.0, 0.0, 0.0] for _ in positions]
    for ia, ib, ic in faces:
        normal = cross(sub(positions[ib], positions[ia]), sub(positions[ic], positions[ia]))
        for index in (ia, ib, ic):
            accum[index][0] += normal[0]
            accum[index][1] += normal[1]
            accum[index][2] += normal[2]
    return [norm3(tuple(value)) for value in accum]


def remove_near_zero_faces(positions, faces):
    """Drop source triangles whose area is numerically insignificant."""
    kept = []
    removed = 0
    for ia, ib, ic in faces:
        normal = cross(sub(positions[ib], positions[ia]), sub(positions[ic], positions[ia]))
        if dot(normal, normal) <= 4e-24:
            removed += 1
        else:
            kept.append((ia, ib, ic))
    return kept, removed


def geometry_stats(positions, faces):
    edge_counts = {}
    signed_volume = 0.0
    surface_area = 0.0
    degenerate = 0
    for ia, ib, ic in faces:
        a, b, c = positions[ia], positions[ib], positions[ic]
        normal = cross(sub(b, a), sub(c, a))
        area = 0.5 * math.sqrt(dot(normal, normal))
        surface_area += area
        if area <= 1e-12:
            degenerate += 1
        signed_volume += dot(a, cross(b, c)) / 6.0
        for x, y in ((ia, ib), (ib, ic), (ic, ia)):
            edge = (x, y) if x < y else (y, x)
            edge_counts[edge] = edge_counts.get(edge, 0) + 1
    nonmanifold = sum(1 for count in edge_counts.values() if count != 2)
    bounds = []
    for axis in range(3):
        values = [position[axis] * 1000.0 for position in positions]
        bounds.append((min(values), max(values)))
    centroid = tuple(
        sum(position[axis] for position in positions) / len(positions) * 1000.0
        for axis in range(3)
    )
    return {
        "centroidMm": centroid,
        "boundsMm": bounds,
        "surfaceAreaMm2": surface_area * 1_000_000.0,
        "signedVolumeMm3": signed_volume * 1_000_000_000.0,
        "closedEdgeManifold": nonmanifold == 0,
        "nonManifoldEdgeCount": nonmanifold,
        "degenerateTriangleCount": degenerate,
    }


def anatomical_centroid_mm(raw_centroid):
    """Convert raw glTF centroid coordinates to neuroimaging x/y/z millimetres."""
    return (
        raw_centroid[0],
        -raw_centroid[2],
        raw_centroid[1],
    )


def anatomical_bounds_mm(raw_bounds):
    """Convert raw x/y(superior)/z(posterior) bounds to x/anterior/superior."""
    x_bounds = raw_bounds[0]
    y_bounds = (-raw_bounds[2][1], -raw_bounds[2][0])
    z_bounds = raw_bounds[1]
    return (x_bounds, y_bounds, z_bounds)


class GlbBuilder:
    def __init__(self):
        self.binary = bytearray()
        self.buffer_views = []
        self.accessors = []
        self.meshes = []
        self.nodes = []

    def align(self):
        while len(self.binary) % 4:
            self.binary.append(0)

    def add_accessor(self, payload: bytes, component_type: int, accessor_type: str, count: int, minimum=None, maximum=None):
        self.align()
        offset = len(self.binary)
        self.binary.extend(payload)
        self.buffer_views.append(
            {"buffer": 0, "byteOffset": offset, "byteLength": len(payload)}
        )
        accessor = {
            "bufferView": len(self.buffer_views) - 1,
            "byteOffset": 0,
            "componentType": component_type,
            "count": count,
            "type": accessor_type,
        }
        if minimum is not None:
            accessor["min"] = minimum
        if maximum is not None:
            accessor["max"] = maximum
        self.accessors.append(accessor)
        return len(self.accessors) - 1

    def add_mesh_node(self, name, positions, normals, colors, labels, faces, extras):
        flat_positions = [float(value) for row in positions for value in row]
        flat_normals = [float(value) for row in normals for value in row]
        flat_colors = [float(value) for row in colors for value in row]
        flat_indices = [int(value) for face in faces for value in face]
        position_min = [min(position[axis] for position in positions) for axis in range(3)]
        position_max = [max(position[axis] for position in positions) for axis in range(3)]

        position_accessor = self.add_accessor(
            struct.pack(f"<{len(flat_positions)}f", *flat_positions),
            5126,
            "VEC3",
            len(positions),
            position_min,
            position_max,
        )
        normal_accessor = self.add_accessor(
            struct.pack(f"<{len(flat_normals)}f", *flat_normals),
            5126,
            "VEC3",
            len(positions),
        )
        color_accessor = self.add_accessor(
            struct.pack(f"<{len(flat_colors)}f", *flat_colors),
            5126,
            "VEC3",
            len(positions),
        )
        label_accessor = self.add_accessor(
            struct.pack(f"<{len(labels)}f", *[float(value) for value in labels]),
            5126,
            "SCALAR",
            len(labels),
        )
        index_accessor = self.add_accessor(
            struct.pack(f"<{len(flat_indices)}H", *flat_indices),
            5123,
            "SCALAR",
            len(flat_indices),
        )
        self.meshes.append(
            {
                "name": f"{name}_geometry",
                "primitives": [
                    {
                        "attributes": {
                            "POSITION": position_accessor,
                            "NORMAL": normal_accessor,
                            "COLOR_0": color_accessor,
                            "_REGION": label_accessor,
                        },
                        "indices": index_accessor,
                        "material": 0,
                    }
                ],
            }
        )
        self.nodes.append({"name": name, "mesh": len(self.meshes) - 1, "extras": extras})
        return len(self.nodes) - 1

    def write(self, path: Path, root_extras):
        # Insert the root node at index 0 after collecting structure nodes.
        child_indices = list(range(len(self.nodes)))
        shifted_nodes = []
        for node in self.nodes:
            copied = dict(node)
            copied["mesh"] = copied["mesh"]
            shifted_nodes.append(copied)
        root = {
            "name": "BrainAtlas",
            "children": [index + 1 for index in child_indices],
            "extras": root_extras,
        }
        nodes = [root] + shifted_nodes
        document = {
            "asset": {"version": "2.0", "generator": GENERATOR},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": nodes,
            "materials": [
                {
                    "name": "brain_vertex_color",
                    "pbrMetallicRoughness": {
                        "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                        "metallicFactor": 0.0,
                        "roughnessFactor": 0.78,
                    },
                }
            ],
            "meshes": self.meshes,
            "accessors": self.accessors,
            "bufferViews": self.buffer_views,
            "buffers": [{"byteLength": len(self.aligned_binary())}],
        }
        write_glb(path, document, self.aligned_binary())

    def aligned_binary(self) -> bytes:
        payload = bytearray(self.binary)
        while len(payload) % 4:
            payload.append(0)
        return bytes(payload)


def write_glb(path: Path, document: dict, binary: bytes):
    json_payload = json.dumps(document, separators=(",", ":")).encode("utf-8")
    while len(json_payload) % 4:
        json_payload += b" "
    total_length = 12 + 8 + len(json_payload) + 8 + len(binary)
    output = bytearray()
    output.extend(struct.pack("<III", 0x46546C67, 2, total_length))
    output.extend(struct.pack("<II", len(json_payload), 0x4E4F534A))
    output.extend(json_payload)
    output.extend(struct.pack("<II", len(binary), 0x004E4942))
    output.extend(binary)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(bytes(output))


def anatomical_to_gltf_m(position_mm):
    x, y, z = position_mm
    return (x / 1000.0, z / 1000.0, -y / 1000.0)


def uv_ellipsoid(center_mm, radii_mm, segments=96, rings=48):
    """Create a closed UV ellipsoid in anatomical RAS millimetres."""
    cx, cy, cz = center_mm
    rx, ry, rz = radii_mm
    positions = [(cx, cy, cz + rz)]
    for ring in range(1, rings):
        theta = math.pi * ring / rings
        sin_theta = math.sin(theta)
        z = cz + rz * math.cos(theta)
        for segment in range(segments):
            phi = 2.0 * math.pi * segment / segments
            positions.append(
                (
                    cx + rx * sin_theta * math.cos(phi),
                    cy + ry * sin_theta * math.sin(phi),
                    z,
                )
            )
    bottom_index = len(positions)
    positions.append((cx, cy, cz - rz))

    faces = []
    first_row = 1
    for segment in range(segments):
        faces.append((0, first_row + segment, first_row + (segment + 1) % segments))
    for ring in range(rings - 2):
        row = 1 + ring * segments
        next_row = row + segments
        for segment in range(segments):
            following = (segment + 1) % segments
            a = row + segment
            b = row + following
            c = next_row + segment
            d = next_row + following
            faces.append((a, c, b))
            faces.append((b, c, d))
    last_row = 1 + (rings - 2) * segments
    for segment in range(segments):
        faces.append(
            (
                last_row + segment,
                bottom_index,
                last_row + (segment + 1) % segments,
            )
        )

    signed_volume = 0.0
    for ia, ib, ic in faces:
        signed_volume += dot(positions[ia], cross(positions[ib], positions[ic])) / 6.0
    if signed_volume < 0.0:
        faces = [(ia, ic, ib) for ia, ib, ic in faces]
    return positions, faces


def scalp_scaffold():
    """Create the approximate scalp envelope used only for sensor visualization."""
    center = (0.0, -10.0, 5.0)
    radii = (88.0, 108.0, 100.0)
    positions_mm, faces = uv_ellipsoid(center, radii)
    positions = [anatomical_to_gltf_m(position) for position in positions_mm]
    color = (0.78, 0.62, 0.54)
    metadata = {
        "name": "M_scalp_surface",
        "role": "scalp_scaffold",
        "hemisphere": "M",
        "system": "modality_scaffold",
        "color": list(color),
        "centerMillimetres": list(center),
        "radiiMillimetres": list(radii),
        "vertexCount": len(positions),
        "faceCount": len(faces),
        "anatomicalAccuracy": (
            "smooth ellipsoidal visualization scaffold fitted around the reference brain; "
            "not a measured scalp, skull, or individual head model"
        ),
    }
    return positions, faces, color, metadata


def build_atlas(female_path: Path, male_path: Path, out: Path) -> dict:
    verify_reference_source(female_path)
    verify_reference_source(male_path)
    female = load_reference(female_path)
    male = load_reference(male_path)
    female_keys = {key for key, _side in female}
    male_keys = {key for key, _side in male}
    require(female_keys == male_keys, "male/female reference structure keys differ")

    left_names = [
        key
        for key, side in female
        if side == "L" and key != "optic_chiasm"
    ]
    # set iteration is not deterministic, so recover first-document order below.
    left_names = []
    for key, side in female.keys():
        if side == "L" and key != "optic_chiasm" and key not in left_names:
            left_names.append(key)
    left_names.sort()
    require(len(left_names) == BILATERAL_COUNT, f"expected {BILATERAL_COUNT} bilateral structures, found {len(left_names)}")
    require(("optic_chiasm", "M") in female, "missing midline optic chiasm")

    # The male and female reference exports use the same topology but their
    # coordinate frames are translated relative to one another. Estimate that
    # rigid translation across all bilateral vertices before averaging;
    # otherwise averaging would blur every structure into two displaced copies.
    offset_sums = [0.0, 0.0, 0.0]
    offset_count = 0
    for key in left_names:
        for side in ("L", "R"):
            f_entry = female[(key, side)]
            m_entry = male[(key, side)]
            require(f_entry["faces"] == m_entry["faces"], f"topology mismatch for {key}_{side}")
            require(len(f_entry["positions"]) == len(m_entry["positions"]), f"vertex mismatch for {key}_{side}")
            for fp, mp in zip(f_entry["positions"], m_entry["positions"]):
                for axis in range(3):
                    offset_sums[axis] += mp[axis] - fp[axis]
                offset_count += 1
    registration_offset = tuple(value / offset_count for value in offset_sums)

    # Average corresponding sex-specific meshes in the registered source frame.
    averaged = {}
    for key in left_names:
        for side in ("L", "R"):
            f_entry = female[(key, side)]
            m_entry = male[(key, side)]
            averaged[(key, side)] = {
                "positions": [
                    tuple(
                        (fp[axis] + (mp[axis] - registration_offset[axis])) * 0.5
                        for axis in range(3)
                    )
                    for fp, mp in zip(f_entry["positions"], m_entry["positions"])
                ],
                "faces": f_entry["faces"],
                "extras": f_entry["extras"],
                "sourceName": f_entry["sourceName"],
            }

    # The optic chiasm has identical corresponding vertices after registration,
    # but two triangles are ordered differently in the source exports. Vertex
    # correspondence is still exact, so average positions and keep the female
    # topology deterministically.
    f_entry = female[("optic_chiasm", "M")]
    m_entry = male[("optic_chiasm", "M")]
    require(len(f_entry["positions"]) == len(m_entry["positions"]), "vertex mismatch for optic chiasm")
    require(len(f_entry["faces"]) == len(m_entry["faces"]), "face-count mismatch for optic chiasm")
    averaged[("optic_chiasm", "M")] = {
        "positions": [
            tuple(
                (fp[axis] + (mp[axis] - registration_offset[axis])) * 0.5
                for axis in range(3)
            )
            for fp, mp in zip(f_entry["positions"], m_entry["positions"])
        ],
        "faces": f_entry["faces"],
        "extras": f_entry["extras"],
        "sourceName": f_entry["sourceName"],
    }

    all_positions = [position for entry in averaged.values() for position in entry["positions"]]
    centers = []
    for axis in range(3):
        values = [position[axis] for position in all_positions]
        centers.append((min(values) + max(values)) * 0.5)

    def transform(position):
        # Reference axes are x lateral, y superior, and z anterior-positive.
        # brain.three.js GLBs use x lateral, y superior, z posterior-positive;
        # neuroimaging anterior-positive coordinates are then (x, -z, y).
        return (
            position[0] - centers[0],
            position[1] - centers[1],
            -(position[2] - centers[2]),
        )

    regions = []
    dense_names = ["Unknown"]
    dense_colors = [[1.0, 1.0, 1.0]]
    structure_entries = []
    total_vertices = 0
    total_faces = 0
    removed_near_zero_faces = 0

    export_entries = []
    for index, key in enumerate(left_names):
        system = classify_system(key)
        for side in ("L", "R"):
            label = index + 1 if side == "L" else BILATERAL_COUNT + index + 1
            entry = averaged[(key, side)]
            positions = [transform(position) for position in entry["positions"]]
            # The z reflection changes coordinate handedness. Reverse winding so
            # face orientation remains outward after the reflection.
            faces = [(a, c, b) for a, b, c in entry["faces"]]
            faces, removed = remove_near_zero_faces(positions, faces)
            removed_near_zero_faces += removed
            color = structure_color(index, side, system)
            stats = geometry_stats(positions, faces)
            anatomical_centroid = anatomical_centroid_mm(stats["centroidMm"])
            anatomical_bounds = anatomical_bounds_mm(stats["boundsMm"])
            region = {
                "id": label,
                "name": f"{side}_{key}",
                "baseName": key,
                "hemisphere": side,
                "system": system,
                "label": entry["extras"].get("label", "-"),
                "ontologyId": entry["extras"].get("ontologyid", "-"),
                "color": list(color),
                "centroidMillimetres": [round(value, 3) for value in anatomical_centroid],
                "boundsMillimetres": {
                    axis_name: [round(anatomical_bounds[axis][0], 3), round(anatomical_bounds[axis][1], 3)]
                    for axis, axis_name in enumerate(("x", "y", "z"))
                },
                "vertexCount": len(positions),
                "faceCount": len(faces),
                "surfaceAreaSquareMillimetres": round(stats["surfaceAreaMm2"], 3),
                "signedVolumeCubicMillimetres": round(stats["signedVolumeMm3"], 3),
                "closedEdgeManifold": stats["closedEdgeManifold"],
                "nonManifoldEdgeCount": stats["nonManifoldEdgeCount"],
                "degenerateTriangleCount": stats["degenerateTriangleCount"],
            }
            regions.append(region)
            dense_names.append(region["name"])
            dense_colors.append(list(color))
            export_entries.append((key, side, region, positions, faces, color, entry["extras"]))
            total_vertices += len(positions)
            total_faces += len(faces)

    # Midline optic chiasm.
    key = "optic_chiasm"
    entry = averaged[(key, "M")]
    positions = [transform(position) for position in entry["positions"]]
    faces = [(a, c, b) for a, b, c in entry["faces"]]
    faces, removed = remove_near_zero_faces(positions, faces)
    removed_near_zero_faces += removed
    color = structure_color(0, "M", "white_matter_tract")
    stats = geometry_stats(positions, faces)
    anatomical_centroid = anatomical_centroid_mm(stats["centroidMm"])
    anatomical_bounds = anatomical_bounds_mm(stats["boundsMm"])
    region = {
        "id": MIDLINE_LABEL,
        "name": "M_optic_chiasm",
        "baseName": key,
        "hemisphere": "M",
        "system": "white_matter_tract",
        "label": entry["extras"].get("label", "optic chiasma"),
        "ontologyId": entry["extras"].get("ontologyid", "UBERON:0000959"),
        "color": list(color),
        "centroidMillimetres": [round(value, 3) for value in anatomical_centroid],
        "boundsMillimetres": {
            axis_name: [round(anatomical_bounds[axis][0], 3), round(anatomical_bounds[axis][1], 3)]
            for axis, axis_name in enumerate(("x", "y", "z"))
        },
        "vertexCount": len(positions),
        "faceCount": len(faces),
        "surfaceAreaSquareMillimetres": round(stats["surfaceAreaMm2"], 3),
        "signedVolumeCubicMillimetres": round(stats["signedVolumeMm3"], 3),
        "closedEdgeManifold": stats["closedEdgeManifold"],
        "nonManifoldEdgeCount": stats["nonManifoldEdgeCount"],
        "degenerateTriangleCount": stats["degenerateTriangleCount"],
    }
    regions.append(region)
    dense_names.append(region["name"])
    dense_colors.append(list(color))
    export_entries.append((key, "M", region, positions, faces, color, entry["extras"]))
    total_vertices += len(positions)
    total_faces += len(faces)

    scalp_positions, scalp_faces, scalp_color, scalp_metadata = scalp_scaffold()
    anatomy_vertex_count = total_vertices
    anatomy_face_count = total_faces
    total_vertices += len(scalp_positions)
    total_faces += len(scalp_faces)

    # Regions are sorted by ID in metadata even though export follows bilateral order.
    regions.sort(key=lambda item: item["id"])
    dense_names = ["Unknown"] + [next(region["name"] for region in regions if region["id"] == label) for label in range(1, MIDLINE_LABEL + 1)]
    dense_colors = [[1.0, 1.0, 1.0]] + [next(region["color"] for region in regions if region["id"] == label) for label in range(1, MIDLINE_LABEL + 1)]

    metadata = {
        "id": ATLAS_ID,
        "name": "brain.three.js Multimodal Whole Brain",
        "version": ATLAS_VERSION,
        "kind": "reference_derived_multimodal_whole_brain_atlas",
        "schema": SCHEMA,
        "schemaVersion": SCHEMA_VERSION,
        "license": "CC-BY-4.0",
        "licenseUrl": CC_BY_4_URL,
        "attribution": (
            "3D Reference Organ for Brain, Female v1.3 and Male v1.3 by Kristen Browne "
            "and Heidi Schlehlein, HuBMAP / Human Reference Atlas, licensed CC BY 4.0; "
            "based on the Allen Human Reference Atlas — 3D, 2020 (Ding et al., 2016)"
        ),
        "modifications": (
            "male/female reference structures were topologically matched, sex-averaged, recentered, "
            "labeled into one multimodal atlas, assigned visualization colors, cleaned of numerically "
            "zero-area source triangles, and supplemented with a smooth scalp visualization scaffold"
        ),
        "sourceData": {
            "license": "CC-BY-4.0",
            "licenseUrl": CC_BY_4_URL,
            "references": [REFERENCE_SOURCES[DEFAULT_FEMALE.name], REFERENCE_SOURCES[DEFAULT_MALE.name]],
            "underlyingAnatomicalReference": {
                "title": "Allen Human Reference Atlas — 3D, 2020",
                "citation": "Ding et al. 2016, Comprehensive Cellular-Resolution Atlas of the Adult Human Brain",
                "doi": "https://doi.org/10.1002/cne.24080",
            },
        },
        "generator": GENERATOR,
        "generation": {
            "deterministic": True,
            "method": "registered sex-averaged Visible Human/Allen reference structures",
            "registrationOffsetMillimetres": [round(value * 1000.0, 6) for value in registration_offset],
            "sourceReferences": [REFERENCE_SOURCES[female_path.name]["title"], REFERENCE_SOURCES[male_path.name]["title"]],
            "sourceReferenceFiles": [female_path.name, male_path.name],
            "sourceReferenceSha256": [REFERENCE_SOURCES[female_path.name]["sha256"], REFERENCE_SOURCES[male_path.name]["sha256"]],
            "coordinateTransform": "recentered; x lateral, y superior, z posterior-positive in glTF",
            "nearZeroAreaSourceTrianglesRemoved": removed_near_zero_faces,
            "bilateralBaseStructures": BILATERAL_COUNT,
            "midlineStructures": 1,
        },
        "coordinateUnits": "meters",
        "sourceGeneratorUnits": "millimetres",
        "suggestedNeuroimagingScale": 1000.0,
        "anatomicalCoordinateSystem": {
            "name": "atlas-centered RAS millimetres",
            "units": "millimetres",
            "axes": {
                "x": "left-negative/right-positive lateral",
                "y": "posterior-negative/anterior-positive",
                "z": "inferior-negative/superior-positive",
            },
            "origin": {
                "coordinatesMillimetres": [0.0, 0.0, 0.0],
                "definition": "midpoint of the min/max bounds of all anatomical structure vertices in the exported atlas",
                "caveat": "visualization origin; not an MNI/template, scanner, or anterior-commissure origin",
            },
            "conversionFromGltf": "anatomical_mm = (x * 1000, -z * 1000, y * 1000)",
        },
        "multimodal": {
            "coordinateFrame": "anatomical-mm",
            "eeg": {
                "supported": True,
                "scaffold": "M_scalp_surface",
                "requiredUserData": [
                    "electrode positions in anatomical RAS millimetres",
                    "per-electrode time series or topographic values",
                ],
            },
            "meg": {
                "supported": True,
                "requiredUserData": [
                    "sensor positions in anatomical RAS millimetres",
                    "optional sensor orientation vectors",
                    "per-sensor time series or field values",
                ],
            },
            "fmri": {
                "supported": True,
                "requiredUserData": [
                    "voxel/sample positions in anatomical RAS millimetres",
                    "activation, statistical, or time-series values",
                ],
                "surfaceTargets": ["cortical", "subcortical", "cerebellar"],
            },
            "connectome": {
                "supported": True,
                "requiredUserData": [
                    "node positions in anatomical RAS millimetres or anatomical structure names",
                    "explicit weighted edges or an adjacency matrix",
                ],
                "nodeTargets": [
                    "anatomical structure centroids",
                    "user-supplied coordinates",
                ],
            },
            "fnirs": {
                "supported": True,
                "scaffold": "M_scalp_surface",
                "requiredUserData": [
                    "source and detector positions in anatomical RAS millimetres",
                    "channel pairs and haemodynamic or statistical values",
                ],
            },
        },
        "labelAttribute": "_REGION",
        "colorAttribute": "COLOR_0",
        "unknownLabel": 0,
        "anatomicalAccuracy": (
            "sex-averaged reference-derived structural visualization atlas; "
            "not validated for clinical, scientific, or individual-subject use"
        ),
        "statistics": {
            "structureCount": len(regions),
            "meshCount": len(regions) + 1,
            "anatomicalMeshCount": len(regions),
            "scaffoldMeshCount": 1,
            "vertexCount": total_vertices,
            "faceCount": total_faces,
            "anatomicalVertexCount": anatomy_vertex_count,
            "anatomicalFaceCount": anatomy_face_count,
            "closedEdgeManifoldStructures": sum(1 for region in regions if region["closedEdgeManifold"]),
            "nonClosedStructures": sum(1 for region in regions if not region["closedEdgeManifold"]),
            "degenerateTriangleCount": sum(region["degenerateTriangleCount"] for region in regions),
        },
        "regions": regions,
        "scaffolds": [scalp_metadata],
        "lut": {
            "ids": [region["id"] for region in regions],
            "names": dense_names,
            "colors": dense_colors,
            "maxId": MIDLINE_LABEL,
        },
    }

    builder = GlbBuilder()
    for key, side, region, positions, faces, color, extras in export_entries:
        normals = compute_normals(positions, faces)
        colors = [color for _ in positions]
        labels = [region["id"] for _ in positions]
        node_name = f"Structure_{region['name']}"
        builder.add_mesh_node(
            node_name,
            positions,
            normals,
            colors,
            labels,
            faces,
            {
                "atlas": ATLAS_ID,
                "regionId": region["id"],
                "regionName": region["name"],
                "baseName": key,
                "hemisphere": side,
                "system": region["system"],
                "ontologyId": region["ontologyId"],
                "sourceName": extras.get("sourceName", region["baseName"]),
                "centroidMillimetres": region["centroidMillimetres"],
            },
        )

    scalp_normals = compute_normals(scalp_positions, scalp_faces)
    builder.add_mesh_node(
        "Modality_M_scalp_surface",
        scalp_positions,
        scalp_normals,
        [scalp_color for _ in scalp_positions],
        [0 for _ in scalp_positions],
        scalp_faces,
        {
            "atlas": ATLAS_ID,
            "role": "scalp_scaffold",
            "regionId": 0,
            "regionName": "Unknown",
            "scaffoldName": "M_scalp_surface",
            "hemisphere": "M",
            "system": "modality_scaffold",
            "centerMillimetres": scalp_metadata["centerMillimetres"],
            "radiiMillimetres": scalp_metadata["radiiMillimetres"],
        },
    )

    root_extras = {
        "atlas": ATLAS_ID,
        "atlasVersion": ATLAS_VERSION,
        "kind": metadata["kind"],
        "schema": SCHEMA,
        "schemaVersion": SCHEMA_VERSION,
        "atlasJson": json.dumps(metadata, separators=(",", ":")),
    }
    builder.write(out, root_extras)
    return metadata


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--female", type=Path, default=DEFAULT_FEMALE)
    parser.add_argument("--male", type=Path, default=DEFAULT_MALE)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    try:
        metadata = build_atlas(args.female, args.male, args.out)
    except (RuntimeError, OSError, ValueError, struct.error) as exc:
        print(f"[models] brain generation failed: {exc}", file=sys.stderr)
        return 1
    stats = metadata["statistics"]
    print("brain generation complete")
    print(f"  glb: {args.out}")
    print(f"  structures: {stats['structureCount']}")
    print(f"  vertices: {stats['vertexCount']}")
    print(f"  faces: {stats['faceCount']}")
    print(f"  anatomical meshes: {stats['anatomicalMeshCount']}")
    print(f"  modality scaffold meshes: {stats['scaffoldMeshCount']}")
    print(f"  closed edge-manifold structures: {stats['closedEdgeManifoldStructures']}")
    print(f"  non-closed structures: {stats['nonClosedStructures']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
