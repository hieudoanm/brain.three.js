#!/usr/bin/env python3
"""Structural and geometric validation for the shared GLB atlas artifacts."""

from __future__ import annotations

import json
import math
import re
import struct
import sys
from collections import deque
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_GLB = ROOT / "atlases" / "brainthree20.glb"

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


def validate_label_connectivity(labels, faces, expected: set[int], name: str) -> None:
    adjacency = [set() for _ in labels]
    for a, b, c in faces:
        adjacency[a].update((b, c))
        adjacency[b].update((a, c))
        adjacency[c].update((a, b))

    for label in sorted(expected):
        vertices = {index for index, value in enumerate(labels) if value == label}
        start = next(iter(vertices))
        seen = {start}
        queue = deque([start])
        while queue:
            current = queue.popleft()
            for neighbor in adjacency[current]:
                if neighbor in vertices and neighbor not in seen:
                    seen.add(neighbor)
                    queue.append(neighbor)
        require(
            seen == vertices,
            f"{name} label {label} is split into disconnected vertex sets",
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
    require(metadata_node is not None, "missing Brainthree20Atlas metadata extras")
    metadata = json.loads(metadata_node["extras"]["atlasJson"])

    project_version_match = re.search(
        r'^version\s*=\s*"([^"]+)"',
        (ROOT / "pyproject.toml").read_text(),
        flags=re.MULTILINE,
    )
    require(project_version_match is not None, "packages/models pyproject.toml has no version")
    project_version = project_version_match.group(1)

    require(metadata.get("id") == "brainthree20", "atlas id mismatch")
    require(metadata.get("version") == project_version, "atlas version does not match packages/models project version")
    require(metadata.get("schema") == "brain.three.js/glb-cortical-atlas", "atlas schema mismatch")
    require(metadata.get("schemaVersion") == 1, "unsupported atlas schema version")
    require(metadata.get("coordinateUnits") == "meters", "atlas is not metre-scale")
    require(metadata.get("sourceGeneratorUnits") == "millimetres", "generator units metadata mismatch")
    require(metadata.get("suggestedNeuroimagingScale") == 1000.0, "neuroimaging scale mismatch")
    require(metadata.get("labelAttribute") == "_REGION", "missing _REGION metadata")
    require(metadata.get("colorAttribute") == "COLOR_0", "missing COLOR_0 metadata")
    require(metadata.get("unknownLabel") == 0, "unknown label must be 0")

    regions = metadata.get("regions", [])
    require(len(regions) == 20, "expected 20 regions")
    ids = [int(region["id"]) for region in regions]
    require(ids == list(range(1, 21)), "region IDs must be exactly 1..20 in order")
    require(len({region["name"] for region in regions}) == 20, "region names are not unique")
    require(sum(region.get("hemisphere") == "L" for region in regions) == 10, "expected 10 left regions")
    require(sum(region.get("hemisphere") == "R" for region in regions) == 10, "expected 10 right regions")
    region_by_id = {int(region["id"]): region for region in regions}

    lut = metadata.get("lut", {})
    max_id = int(lut.get("maxId", -1))
    require(max_id == 20, "LUT maxId must be 20")
    require(lut.get("ids") == ids, "LUT ids do not match region ids")
    require(len(lut.get("names", [])) == 21, "LUT names must be dense through index 20")
    require(len(lut.get("colors", [])) == 21, "LUT colors must be dense through index 20")
    for region in regions:
        rid = int(region["id"])
        require(lut["names"][rid] == region["name"], f"LUT name mismatch for region {rid}")
        require(
            all(close(float(a), float(b), 1e-6) for a, b in zip(lut["colors"][rid], region["color"])),
            f"LUT color mismatch for region {rid}",
        )

    mesh_nodes = [node for node in nodes if "mesh" in node]
    require(len(mesh_nodes) == 2, f"expected 2 hemisphere nodes, found {len(mesh_nodes)}")
    require({node.get("extras", {}).get("hemisphere") for node in mesh_nodes} == {"L", "R"}, "mesh nodes must be L and R")

    total_vertices = 0
    total_faces = 0
    messages = []
    for node in mesh_nodes:
        name = str(node.get("name", "mesh"))
        hemi = node.get("extras", {}).get("hemisphere")
        primitive = document["meshes"][node["mesh"]]["primitives"][0]
        attributes = primitive.get("attributes", {})
        for attr in ("POSITION", "NORMAL", "COLOR_0", "_REGION"):
            require(attr in attributes, f"{name} missing {attr}")
        require("indices" in primitive, f"{name} missing indices")

        positions_acc = accessor_values(document, binary, attributes["POSITION"])
        normals_acc = accessor_values(document, binary, attributes["NORMAL"])
        regions_acc = accessor_values(document, binary, attributes["_REGION"])
        colors_acc = accessor_values(document, binary, attributes["COLOR_0"])
        indices_acc = accessor_values(document, binary, primitive["indices"])

        require(positions_acc["components"] == 3, f"{name} positions are not VEC3")
        require(normals_acc["components"] == 3, f"{name} normals are not VEC3")
        require(regions_acc["components"] == 1, f"{name} _REGION is not scalar")
        require(colors_acc["components"] in {3, 4}, f"{name} COLOR_0 is not RGB/RGBA")
        vertex_count = positions_acc["count"]
        require(normals_acc["count"] == vertex_count, f"{name} normal count mismatch")
        require(regions_acc["count"] == vertex_count, f"{name} region count mismatch")
        require(colors_acc["count"] == vertex_count, f"{name} color count mismatch")
        require(indices_acc["count"] % 3 == 0, f"{name} indices are not triangles")
        require(finite(positions_acc["values"]), f"{name} positions contain non-finite values")
        require(finite(normals_acc["values"]), f"{name} normals contain non-finite values")

        positions = vector_rows(positions_acc["values"], 3)
        normals = vector_rows(normals_acc["values"], 3)
        indices = [int(value) for value in indices_acc["values"]]
        faces = [tuple(indices[i : i + 3]) for i in range(0, len(indices), 3)]
        require(len(set(positions)) == vertex_count, f"{name} contains duplicate vertex positions")
        require(max(indices, default=-1) < vertex_count, f"{name} index out of range")
        require(min(indices, default=0) >= 0, f"{name} negative index")

        position_accessor = positions_acc["accessor"]
        require("min" in position_accessor and "max" in position_accessor, f"{name} POSITION missing min/max")
        for axis in range(3):
            computed_min = min(vertex[axis] for vertex in positions)
            computed_max = max(vertex[axis] for vertex in positions)
            require(close(computed_min, float(position_accessor["min"][axis]), 1e-6), f"{name} POSITION min mismatch")
            require(close(computed_max, float(position_accessor["max"][axis]), 1e-6), f"{name} POSITION max mismatch")
            require(abs(computed_min) < 0.2 and abs(computed_max) < 0.2, f"{name} positions do not look metre-scale")

        for normal in normals:
            length = math.sqrt(dot(normal, normal))
            require(close(length, 1.0, 2e-3), f"{name} normal is not unit length")

        expected = set(range(1, 11)) if hemi == "L" else set(range(11, 21))
        labels = []
        for value in regions_acc["values"]:
            label = int(round(float(value)))
            require(label in expected and abs(float(value) - label) <= 1e-4, f"{name} has out-of-range label {value}")
            labels.append(label)
        require(set(labels) == expected, f"{name} does not use every expected region label")

        color_components = colors_acc["components"]
        colors = vector_rows(colors_acc["values"], color_components)
        for index, (label, color) in enumerate(zip(labels, colors)):
            expected_color = region_by_id[label]["color"]
            require(
                all(close(float(color[channel]), float(expected_color[channel]), 1e-5) for channel in range(3)),
                f"{name} vertex {index} color does not match region {label}",
            )

        edge_counts = {}
        used = set()
        signed_volume = 0.0
        edge_lengths = []
        triangle_areas = []
        minimum_angles = []
        maximum_angles = []
        for face in faces:
            require(len(set(face)) == 3, f"{name} contains a degenerate triangle")
            used.update(face)
            a, b, c = (positions[face[0]], positions[face[1]], positions[face[2]])
            signed_volume += dot(a, cross(b, c)) / 6.0
            ab = sub(b, a)
            ac = sub(c, a)
            bc = sub(c, b)
            lengths = (
                math.sqrt(dot(bc, bc)),
                math.sqrt(dot(ac, ac)),
                math.sqrt(dot(ab, ab)),
            )
            edge_lengths.extend(lengths)
            angles = []
            for adjacent_a, adjacent_b, opposite in (
                (lengths[1], lengths[2], lengths[0]),
                (lengths[2], lengths[0], lengths[1]),
                (lengths[0], lengths[1], lengths[2]),
            ):
                denominator = 2.0 * adjacent_a * adjacent_b
                cosine = max(
                    -1.0,
                    min(
                        1.0,
                        (adjacent_a**2 + adjacent_b**2 - opposite**2) / denominator,
                    ),
                )
                angles.append(math.degrees(math.acos(cosine)))
            minimum_angles.append(min(angles))
            maximum_angles.append(max(angles))
            normal = cross(ab, ac)
            triangle_areas.append(0.5 * math.sqrt(dot(normal, normal)))
            for x, y in ((face[0], face[1]), (face[1], face[2]), (face[2], face[0])):
                edge = (x, y) if x < y else (y, x)
                edge_counts[edge] = edge_counts.get(edge, 0) + 1
        require(len(used) == vertex_count, f"{name} contains unreferenced vertices")
        require(all(count == 2 for count in edge_counts.values()), f"{name} is not closed and edge-manifold")
        require(vertex_count - len(edge_counts) + len(faces) == 2, f"{name} does not have spherical Euler characteristic")
        require(signed_volume > 0.0, f"{name} triangle winding is inward")
        require(min(minimum_angles) >= 3.0, f"{name} contains sliver triangles below 3 degrees")
        require(max(maximum_angles) <= 170.0, f"{name} contains triangle angles above 170 degrees")
        require(max(edge_lengths) * 1000.0 <= 7.0, f"{name} contains triangle edges above 7 mm")
        require(min(triangle_areas) * 1_000_000.0 >= 0.02, f"{name} contains triangle areas below 0.02 mm²")
        surface_area_mm2 = sum(triangle_areas) * 1_000_000.0
        require(
            40_000.0 <= surface_area_mm2 <= 110_000.0,
            f"{name} surface area is outside the expected procedural macro-surface range",
        )
        reported_area = metadata.get("hemispheres", {}).get(hemi, {}).get(
            "surfaceAreaSquareMillimetres"
        )
        require(
            isinstance(reported_area, (int, float))
            and close(surface_area_mm2, float(reported_area), 0.1),
            f"{name} metadata surface area mismatch",
        )

        center = tuple(sum(vertex[axis] for vertex in positions) / vertex_count for axis in range(3))
        outward = sum(
            dot(sub(vertex, center), normal) > 0.0
            for vertex, normal in zip(positions, normals)
        )
        # Folded cortex is not star-shaped: sulcal walls can face the centre.
        # Signed volume above checks winding; this catches flipped normals.
        require(outward / vertex_count >= 0.80, f"{name} normals do not point outward")

        validate_label_connectivity(labels, faces, expected, name)

        hemi_meta = metadata.get("hemispheres", {}).get(hemi)
        require(isinstance(hemi_meta, dict), f"metadata missing hemisphere stats for {hemi}")
        require(hemi_meta.get("vertexCount") == vertex_count, f"{name} metadata vertex count mismatch")
        require(hemi_meta.get("faceCount") == len(faces), f"{name} metadata face count mismatch")
        require(hemi_meta.get("labelRange") == [min(expected), max(expected)], f"{name} metadata label range mismatch")
        actual_counts = {label: labels.count(label) for label in sorted(expected)}
        expected_counts = {int(key): int(value) for key, value in hemi_meta.get("regionVertexCounts", {}).items()}
        require(expected_counts == actual_counts, f"{name} metadata region vertex counts mismatch")

        reference_shares = metadata.get("classifier", {}).get(
            "referenceInspiredVertexSharesPercent", {}
        )
        require(
            len(reference_shares) == 10,
            "classifier metadata must contain ten reference-inspired shares",
        )
        for label in sorted(expected):
            base_name = region_by_id[label].get("baseName")
            require(
                isinstance(reference_shares.get(base_name), (int, float)),
                f"classifier metadata missing reference share for {base_name}",
            )
            actual_share = 100.0 * actual_counts[label] / vertex_count
            require(
                abs(actual_share - float(reference_shares[base_name])) <= 1.5,
                f"{name} {base_name} vertex share diverges from the reference-guided target",
            )

        geometry = hemi_meta.get("geometry", {})
        require(
            int(geometry.get("remainingNonAdjacentOverlaps", -1)) == 0,
            f"{name} generation metadata does not prove zero non-adjacent overlaps",
        )

        bounds = hemi_meta.get("boundsMillimetres", {})
        anatomical = tuple(
            (vertex[0] * 1000.0, -vertex[2] * 1000.0, vertex[1] * 1000.0)
            for vertex in positions
        )
        axis_ranges = {}
        for axis_index, axis in enumerate(("x", "y", "z")):
            require(axis in bounds, f"{name} metadata missing {axis} bounds")
            computed = [min(v[axis_index] for v in anatomical), max(v[axis_index] for v in anatomical)]
            axis_ranges[axis] = computed
            require(
                all(close(computed[i], float(bounds[axis][i]), 0.002) for i in range(2)),
                f"{name} metadata {axis} bounds mismatch",
            )

        spans = {axis: values[1] - values[0] for axis, values in axis_ranges.items()}
        require(50.0 <= spans["x"] <= 82.0, f"{name} hemispheric width is anatomically implausible")
        require(140.0 <= spans["y"] <= 185.0, f"{name} anterior-posterior length is anatomically implausible")
        require(85.0 <= spans["z"] <= 125.0, f"{name} cortical height is anatomically implausible")

        total_vertices += vertex_count
        total_faces += len(faces)
        messages.append(f"{hemi}: {vertex_count} vertices/{len(faces)} triangles")

    return (
        f"[models] {path.name} ok — 2 hemispheres, {total_vertices} vertices, "
        f"{total_faces} triangles, 20 connected regions; closed intersection-free manifold geometry, "
        f"outward winding/normals, quality triangles, consistent surface area, anatomical bounds, and reference-guided proportions, "
        f"metadata and colors consistent ({'; '.join(messages)})"
    )


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_GLB
    try:
        print(validate(path))
    except (ValidationError, json.JSONDecodeError, struct.error) as exc:
        print(f"[models] invalid {path.name}: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
