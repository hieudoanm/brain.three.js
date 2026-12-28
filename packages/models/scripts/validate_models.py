#!/usr/bin/env python3
"""Structural and geometric validation for the shared GLB atlas artifacts."""

from __future__ import annotations

import json
import math
import struct
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]

COMPONENT_FORMATS = {
    5120: ("b", 1),
    5121: ("B", 1),
    5122: ("h", 2),
    5123: ("H", 2),
    5125: ("I", 4),
    5126: ("f", 4),
}
COMPONENT_COUNTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


class ValidationError(ValueError):
    pass


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValidationError(message)


def read_glb(path: Path) -> tuple[dict[str, Any], bytes]:
    payload = path.read_bytes()
    require(len(payload) >= 20, "file too short")
    magic, version, declared_length = struct.unpack_from("<III", payload, 0)
    require(magic == 0x46546C67, "missing glTF magic")
    require(version == 2, "glTF version is not 2")
    require(declared_length == len(payload), "length header mismatch")

    json_length, json_type = struct.unpack_from("<II", payload, 12)
    require(json_type == 0x4E4F534A, "first chunk is not JSON")
    json_start = 20
    json_end = json_start + json_length
    document = json.loads(payload[json_start:json_end].decode("utf-8"))

    require(json_end + 8 <= len(payload), "missing binary chunk header")
    bin_length, bin_type = struct.unpack_from("<II", payload, json_end)
    require(bin_type == 0x004E4942, "second chunk is not BIN")
    binary = payload[json_end + 8 : json_end + 8 + bin_length]
    require(len(binary) == bin_length, "binary chunk is truncated")
    return document, binary


def accessor_values(document: dict[str, Any], binary: bytes, index: int):
    try:
        accessor = document["accessors"][index]
        view = document["bufferViews"][accessor["bufferView"]]
    except (IndexError, KeyError, TypeError) as exc:
        raise ValidationError(f"invalid accessor index {index}") from exc

    component_type = accessor.get("componentType")
    try:
        fmt, component_size = COMPONENT_FORMATS[component_type]
        components = COMPONENT_COUNTS[accessor["type"]]
    except KeyError as exc:
        raise ValidationError(f"unsupported accessor format for index {index}") from exc

    count = int(accessor["count"])
    tight_stride = component_size * components
    stride = int(view.get("byteStride", tight_stride))
    start = int(view.get("byteOffset", 0)) + int(accessor.get("byteOffset", 0))
    values = []
    for item in range(count):
        offset = start + item * stride
        for component in range(components):
            value = struct.unpack_from(
                f"<{fmt}", binary, offset + component * component_size
            )[0]
            if accessor.get("normalized") and component_type != 5126:
                maximum = {
                    5120: 127.0,
                    5121: 255.0,
                    5122: 32767.0,
                    5123: 65535.0,
                    5125: 4294967295.0,
                }[component_type]
                value = max(float(value) / maximum, -1.0)
            values.append(value)
    return {
        "values": values,
        "count": count,
        "components": components,
        "accessor": accessor,
    }


def finite(values) -> bool:
    return all(math.isfinite(float(value)) for value in values)


def close(a: float, b: float, tolerance: float = 1e-5) -> bool:
    return abs(a - b) <= tolerance


def vector_rows(values, components: int):
    return [tuple(values[i : i + components]) for i in range(0, len(values), components)]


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


def validate_multimodal_brain(
    path: Path,
    document: dict[str, Any],
    binary: bytes,
    metadata: dict[str, Any],
) -> str:
    """Validate the consolidated multi-structure multimodal brain atlas."""
    require(metadata.get("id") == "brain", "atlas id mismatch")
    require(metadata.get("version") == "0.0.1", "atlas version mismatch")
    require(metadata.get("schema") == "brain.three.js/glb-multimodal-atlas", "multimodal atlas schema mismatch")
    require(metadata.get("schemaVersion") == 1, "unsupported multimodal atlas schema version")
    require(metadata.get("kind") == "reference_derived_multimodal_whole_brain_atlas", "multimodal atlas kind mismatch")
    require(metadata.get("license") == "CC-BY-4.0", "brain data license metadata mismatch")
    require("Kristen Browne" in str(metadata.get("attribution", "")), "brain attribution metadata missing")
    require(isinstance(metadata.get("sourceData", {}).get("references"), list), "brain source reference metadata missing")
    require(metadata.get("coordinateUnits") == "meters", "structural atlas is not metre-scale")
    require(metadata.get("sourceGeneratorUnits") == "millimetres", "structural atlas generator units mismatch")
    require(metadata.get("suggestedNeuroimagingScale") == 1000.0, "structural atlas neuroimaging scale mismatch")
    coord = metadata.get("anatomicalCoordinateSystem", {})
    require(coord.get("units") == "millimetres", "anatomical coordinate units mismatch")
    require(coord.get("name") == "atlas-centered RAS millimetres", "anatomical coordinate name mismatch")
    origin = coord.get("origin", {})
    require(origin.get("coordinatesMillimetres") == [0.0, 0.0, 0.0], "anatomical origin coordinates mismatch")
    require("min/max bounds" in origin.get("definition", ""), "missing anatomical origin definition")
    require("not an MNI" in origin.get("caveat", ""), "missing anatomical origin caveat")
    require("conversionFromGltf" in coord, "missing glTF conversion metadata")
    require(metadata.get("labelAttribute") == "_REGION", "structural atlas missing _REGION metadata")
    require(metadata.get("colorAttribute") == "COLOR_0", "structural atlas missing COLOR_0 metadata")
    require(metadata.get("unknownLabel") == 0, "structural atlas unknown label must be 0")

    regions = metadata.get("regions", [])
    require(len(regions) == 283, "brain must contain 283 exported structural regions")
    ids = [int(region["id"]) for region in regions]
    require(ids == list(range(1, 284)), "brain region IDs must be exactly 1..283 in order")
    require(len({region["name"] for region in regions}) == 283, "brain region names are not unique")
    require(sum(region.get("hemisphere") == "L" for region in regions) == 141, "expected 141 left structures")
    require(sum(region.get("hemisphere") == "R" for region in regions) == 141, "expected 141 right structures")
    require(sum(region.get("hemisphere") == "M" for region in regions) == 1, "expected one midline structure")
    require(
        sum(str(region.get("ontologyId", "")).startswith("UBERON:") for region in regions) >= 100,
        "brain ontology coverage is unexpectedly low",
    )
    region_by_id = {int(region["id"]): region for region in regions}

    lut = metadata.get("lut", {})
    require(int(lut.get("maxId", -1)) == 283, "brain LUT maxId must be 283")
    require(lut.get("ids") == ids, "brain LUT ids mismatch")
    require(len(lut.get("names", [])) == 284, "brain LUT names must be dense through 283")
    require(len(lut.get("colors", [])) == 284, "brain LUT colors must be dense through 283")
    for region in regions:
        rid = int(region["id"])
        require(lut["names"][rid] == region["name"], f"brain LUT name mismatch for region {rid}")
        require(
            all(close(float(a), float(b), 1e-6) for a, b in zip(lut["colors"][rid], region["color"])),
            f"brain LUT color mismatch for region {rid}",
        )

    multimodal = metadata.get("multimodal", {})
    require(multimodal.get("coordinateFrame") == "anatomical-mm", "multimodal coordinate frame mismatch")
    for modality in ("eeg", "meg", "fmri", "connectome", "fnirs"):
        require(isinstance(multimodal.get(modality), dict), f"missing {modality} multimodal metadata")
        require(multimodal[modality].get("supported") is True, f"{modality} is not marked supported")

    scaffolds = metadata.get("scaffolds", [])
    require(len(scaffolds) == 1, "brain must contain exactly one scalp scaffold metadata entry")
    scalp_metadata = scaffolds[0]
    require(scalp_metadata.get("name") == "M_scalp_surface", "scalp scaffold metadata name mismatch")

    nodes = document.get("nodes", [])
    all_mesh_nodes = [node for node in nodes if "mesh" in node]
    mesh_nodes = [
        node for node in all_mesh_nodes
        if node.get("extras", {}).get("role") != "scalp_scaffold"
    ]
    scaffold_nodes = [
        node for node in all_mesh_nodes
        if node.get("extras", {}).get("role") == "scalp_scaffold"
    ]
    require(len(mesh_nodes) == 283, f"brain expected 283 anatomical mesh nodes, found {len(mesh_nodes)}")
    require(len(scaffold_nodes) == 1, f"brain expected one scalp scaffold mesh, found {len(scaffold_nodes)}")
    require(len(all_mesh_nodes) == 284, f"brain expected 284 total mesh nodes, found {len(all_mesh_nodes)}")

    total_vertices = 0
    total_faces = 0
    manifold_count = 0
    degenerate_total = 0
    all_positions = []
    valid_systems = {
        "cortical",
        "subcortical",
        "thalamic",
        "cerebellar",
        "brainstem",
        "white_matter_tract",
        "ventricular",
    }
    for node in mesh_nodes:
        name = str(node.get("name", "structure"))
        extras = node.get("extras", {})
        region_id = int(extras.get("regionId", -1))
        require(region_id in region_by_id, f"{name} has invalid region id {region_id}")
        region = region_by_id[region_id]
        require(extras.get("regionName") == region["name"], f"{name} region name mismatch")
        require(extras.get("hemisphere") == region["hemisphere"], f"{name} hemisphere mismatch")
        require(extras.get("system") == region["system"], f"{name} system mismatch")
        require(region["system"] in valid_systems, f"{name} uses unknown anatomical system {region['system']}")

        primitive = document["meshes"][node["mesh"]]["primitives"][0]
        attributes = primitive.get("attributes", {})
        for attr in ("POSITION", "NORMAL", "COLOR_0", "_REGION"):
            require(attr in attributes, f"{name} missing {attr}")
        positions_acc = accessor_values(document, binary, attributes["POSITION"])
        normals_acc = accessor_values(document, binary, attributes["NORMAL"])
        colors_acc = accessor_values(document, binary, attributes["COLOR_0"])
        labels_acc = accessor_values(document, binary, attributes["_REGION"])
        indices_acc = accessor_values(document, binary, primitive["indices"])
        vertex_count = positions_acc["count"]
        require(vertex_count == int(region["vertexCount"]), f"{name} metadata vertex count mismatch")
        require(normals_acc["count"] == vertex_count, f"{name} normal count mismatch")
        require(colors_acc["count"] == vertex_count, f"{name} color count mismatch")
        require(labels_acc["count"] == vertex_count, f"{name} label count mismatch")
        require(indices_acc["count"] % 3 == 0, f"{name} indices are not triangles")
        face_count = indices_acc["count"] // 3
        require(face_count == int(region["faceCount"]), f"{name} metadata face count mismatch")

        require(finite(positions_acc["values"]), f"{name} positions contain non-finite values")
        require(finite(normals_acc["values"]), f"{name} normals contain non-finite values")
        positions = vector_rows(positions_acc["values"], 3)
        normals = vector_rows(normals_acc["values"], 3)
        colors = vector_rows(colors_acc["values"], colors_acc["components"])
        labels = [int(round(float(value))) for value in labels_acc["values"]]
        indices = [int(value) for value in indices_acc["values"]]
        require(all(label == region_id for label in labels), f"{name} labels are not constant region id")
        require(min(indices, default=0) >= 0 and max(indices, default=-1) < vertex_count, f"{name} index out of range")
        for index, normal in enumerate(normals):
            length = math.sqrt(dot(normal, normal))
            require(close(length, 1.0, 2e-3), f"{name} normal {index} is not unit length")
        expected_color = region["color"]
        for index, color in enumerate(colors):
            require(
                all(close(float(color[channel]), float(expected_color[channel]), 1e-5) for channel in range(3)),
                f"{name} vertex {index} color does not match region color",
            )

        centroid = tuple(
            sum(vertex[axis] for vertex in positions) / vertex_count * 1000.0
            for axis in range(3)
        )
        anatomical_centroid = (centroid[0], -centroid[2], centroid[1])
        require(
            all(
                close(anatomical_centroid[axis], float(region["centroidMillimetres"][axis]), 0.002)
                for axis in range(3)
            ),
            f"{name} metadata centroid mismatch",
        )
        anatomical_rows = [
            (vertex[0] * 1000.0, -vertex[2] * 1000.0, vertex[1] * 1000.0)
            for vertex in positions
        ]
        for axis_index, axis in enumerate(("x", "y", "z")):
            values = [row[axis_index] for row in anatomical_rows]
            expected = region["boundsMillimetres"][axis]
            require(close(min(values), float(expected[0]), 0.002), f"{name} metadata {axis} minimum mismatch")
            require(close(max(values), float(expected[1]), 0.002), f"{name} metadata {axis} maximum mismatch")

        edge_counts = {}
        degenerate = 0
        for i in range(0, len(indices), 3):
            face = tuple(indices[i : i + 3])
            require(len(set(face)) == 3, f"{name} contains a degenerate indexed triangle")
            a, b, c = (positions[face[0]], positions[face[1]], positions[face[2]])
            area_vector = cross(sub(b, a), sub(c, a))
            if dot(area_vector, area_vector) <= 1e-24:
                degenerate += 1
            for x, y in ((face[0], face[1]), (face[1], face[2]), (face[2], face[0])):
                edge = (x, y) if x < y else (y, x)
                edge_counts[edge] = edge_counts.get(edge, 0) + 1
        nonmanifold = sum(1 for count in edge_counts.values() if count != 2)
        require(nonmanifold == int(region["nonManifoldEdgeCount"]), f"{name} non-manifold edge metadata mismatch")
        require((nonmanifold == 0) == bool(region["closedEdgeManifold"]), f"{name} manifold metadata mismatch")
        require(
            degenerate == int(region.get("degenerateTriangleCount", -1)),
            f"{name} degenerate-triangle metadata mismatch",
        )
        manifold_count += int(nonmanifold == 0)
        degenerate_total += degenerate

        total_vertices += vertex_count
        total_faces += face_count
        all_positions.extend(positions)

    anatomical_vertices = total_vertices
    anatomical_faces = total_faces

    scaffold_node = scaffold_nodes[0]
    scaffold_name = str(scaffold_node.get("name", "scalp scaffold"))
    primitive = document["meshes"][scaffold_node["mesh"]]["primitives"][0]
    attributes = primitive.get("attributes", {})
    for attr in ("POSITION", "NORMAL", "COLOR_0", "_REGION"):
        require(attr in attributes, f"{scaffold_name} missing {attr}")
    positions_acc = accessor_values(document, binary, attributes["POSITION"])
    normals_acc = accessor_values(document, binary, attributes["NORMAL"])
    colors_acc = accessor_values(document, binary, attributes["COLOR_0"])
    labels_acc = accessor_values(document, binary, attributes["_REGION"])
    indices_acc = accessor_values(document, binary, primitive["indices"])
    scaffold_vertex_count = positions_acc["count"]
    scaffold_face_count = indices_acc["count"] // 3
    require(scaffold_vertex_count == int(scalp_metadata["vertexCount"]), "scalp scaffold vertex-count metadata mismatch")
    require(scaffold_face_count == int(scalp_metadata["faceCount"]), "scalp scaffold face-count metadata mismatch")
    require(normals_acc["count"] == scaffold_vertex_count, "scalp scaffold normal count mismatch")
    require(colors_acc["count"] == scaffold_vertex_count, "scalp scaffold color count mismatch")
    require(labels_acc["count"] == scaffold_vertex_count, "scalp scaffold label count mismatch")
    require(indices_acc["count"] % 3 == 0, "scalp scaffold indices are not triangles")
    require(finite(positions_acc["values"]), "scalp scaffold positions contain non-finite values")
    positions = vector_rows(positions_acc["values"], 3)
    indices = [int(value) for value in indices_acc["values"]]
    require(min(indices) >= 0 and max(indices) < scaffold_vertex_count, "scalp scaffold index out of range")
    require(
        all(int(round(float(value))) == 0 for value in labels_acc["values"]),
        "scalp scaffold labels must use the unknown anatomical label 0",
    )
    expected_color = scalp_metadata["color"]
    require(
        all(
            all(close(float(color[channel]), float(expected_color[channel]), 1e-5) for channel in range(3))
            for color in vector_rows(colors_acc["values"], colors_acc["components"])
        ),
        "scalp scaffold colors do not match metadata",
    )
    edge_counts = {}
    degenerate = 0
    for i in range(0, len(indices), 3):
        face = tuple(indices[i : i + 3])
        require(len(set(face)) == 3, "scalp scaffold contains a degenerate indexed triangle")
        a, b, c = (positions[face[0]], positions[face[1]], positions[face[2]])
        area_vector = cross(sub(b, a), sub(c, a))
        if dot(area_vector, area_vector) <= 1e-24:
            degenerate += 1
        for x, y in ((face[0], face[1]), (face[1], face[2]), (face[2], face[0])):
            edge = (x, y) if x < y else (y, x)
            edge_counts[edge] = edge_counts.get(edge, 0) + 1
    require(degenerate == 0, "scalp scaffold contains zero-area triangles")
    require(all(count == 2 for count in edge_counts.values()), "scalp scaffold is not closed edge-manifold")
    require(
        scaffold_vertex_count - len(edge_counts) + scaffold_face_count == 2,
        "scalp scaffold does not have spherical Euler characteristic 2",
    )
    center = [float(value) for value in scalp_metadata["centerMillimetres"]]
    radii = [float(value) for value in scalp_metadata["radiiMillimetres"]]
    anatomical_rows = [
        (vertex[0] * 1000.0, -vertex[2] * 1000.0, vertex[1] * 1000.0)
        for vertex in positions
    ]
    for axis in range(3):
        values = [row[axis] for row in anatomical_rows]
        require(close(min(values), center[axis] - radii[axis], 0.75), "scalp scaffold minimum bound mismatch")
        require(close(max(values), center[axis] + radii[axis], 0.75), "scalp scaffold maximum bound mismatch")
    require(radii[0] >= 82.0 and radii[1] >= 100.0 and radii[2] >= 92.0, "scalp scaffold is too small for EEG/fNIRS visualization")

    total_vertices += scaffold_vertex_count
    total_faces += scaffold_face_count

    statistics = metadata.get("statistics", {})
    require(int(statistics.get("structureCount", -1)) == 283, "brain structure-count metadata mismatch")
    require(int(statistics.get("meshCount", -1)) == 284, "brain mesh-count metadata mismatch")
    require(int(statistics.get("anatomicalMeshCount", -1)) == 283, "brain anatomical mesh-count metadata mismatch")
    require(int(statistics.get("scaffoldMeshCount", -1)) == 1, "brain scaffold mesh-count metadata mismatch")
    require(int(statistics.get("vertexCount", -1)) == total_vertices, "brain total vertex metadata mismatch")
    require(int(statistics.get("faceCount", -1)) == total_faces, "brain total face metadata mismatch")
    require(int(statistics.get("anatomicalVertexCount", -1)) == anatomical_vertices, "brain anatomical vertex metadata mismatch")
    require(int(statistics.get("anatomicalFaceCount", -1)) == anatomical_faces, "brain anatomical face metadata mismatch")
    require(int(statistics.get("closedEdgeManifoldStructures", -1)) == manifold_count, "brain manifold-count metadata mismatch")
    require(int(statistics.get("nonClosedStructures", -1)) == 283 - manifold_count, "brain nonclosed-count metadata mismatch")
    require(
        int(statistics.get("degenerateTriangleCount", -1)) == degenerate_total,
        "brain degenerate-triangle-count metadata mismatch",
    )
    require(degenerate_total <= 16, "brain contains too many zero-area source triangles")

    spans = []
    for axis in range(3):
        values = [vertex[axis] * 1000.0 for vertex in all_positions]
        spans.append(max(values) - min(values))
    require(125.0 <= spans[0] <= 150.0, "brain whole-brain width is implausible")
    require(135.0 <= spans[1] <= 160.0, "brain whole-brain height is implausible")
    require(155.0 <= spans[2] <= 180.0, "brain whole-brain length is implausible")

    return (
        f"[models] {path.name} ok — 283 structures (141 bilateral + midline), "
        f"{total_vertices} vertices, {total_faces} triangles, {manifold_count} closed edge-manifold structures, "
        f"one closed scalp scaffold; {degenerate_total} zero-area triangles; multimodal metadata, ontology, labels, "
        f"colors, centroids, bounds, and anatomical dimensions consistent"
    )


def validate(path: Path) -> str:
    require(path.is_file(), f"file does not exist: {path}")
    document, binary = read_glb(path)
    require(document.get("asset", {}).get("version") == "2.0", "asset version is not 2.0")

    nodes = document.get("nodes", [])
    metadata_node = next(
        (node for node in nodes if isinstance(node.get("extras", {}).get("atlasJson"), str)),
        None,
    )
    require(metadata_node is not None, "missing brain atlas metadata extras")
    metadata = json.loads(metadata_node["extras"]["atlasJson"])
    require(metadata.get("id") == "brain", "atlas id mismatch")
    return validate_multimodal_brain(path, document, binary, metadata)



def main() -> int:
    paths = [Path(argument) for argument in sys.argv[1:]]
    if not paths:
        paths = sorted((ROOT / "atlases").glob("*.glb"))
        if not paths:
            print("[models] no atlas GLBs found to validate", file=sys.stderr)
            return 1

    failed = False
    for path in paths:
        try:
            print(validate(path))
        except (ValidationError, json.JSONDecodeError, struct.error) as exc:
            print(f"[models] invalid {path.name}: {exc}", file=sys.stderr)
            failed = True
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
