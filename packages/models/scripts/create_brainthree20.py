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
from mathutils import Vector, noise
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
        },
        "classifier": {
            "type": "warped_weighted_nearest_center",
            "coordinateUnits": "millimetres",
            "axisWeights": {"x": 22.0, "y": 29.0, "z": 23.0},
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
    x = -25.0 - 43.0 * (-ux) if ux < 0.0 else -25.0 + 23.0 * ux ** 0.35
    y = -4.0 + (80.0 if uy >= 0.0 else 88.0) * uy
    z = 4.0 + (62.0 if uz >= 0.0 else 40.0) * uz

    # Narrower frontal and occipital poles, measured from the medial wall.
    width = 1.0 - 0.16 * smoothstep(20.0, 76.0, y) - 0.20 * smoothstep(-35.0, -92.0, y)
    x = -2.0 + (x + 2.0) * width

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


def fold_field(p: Vector) -> float:
    """Domain-warped Perlin noise; its zero crossings become sulci."""
    def sample(q: Vector) -> float:
        return noise.noise(q, noise_basis="PERLIN_ORIGINAL")

    q = p / 24.0
    warp = Vector((
        sample(q + Vector((11.3, 2.1, 7.7))),
        sample(q + Vector((3.9, 17.2, 1.4))),
        sample(q + Vector((8.6, 5.5, 13.8))),
    ))
    # Compressing y less than x/z elongates folds, so they do not look spotty.
    r = Vector((p.x / 15.0, p.y / 18.0, p.z / 14.0)) + warp * 0.55
    return sample(r)


def sulcus_depth(p: Vector) -> float:
    """Millimetres to carve at a point on the smooth surface."""
    value = fold_field(p)
    step = 0.5
    gradient = Vector((
        fold_field(p + Vector((step, 0, 0))) - value,
        fold_field(p + Vector((0, step, 0))) - value,
        fold_field(p + Vector((0, 0, step))) - value,
    )) / step
    # Dividing by the gradient gives sulci of roughly constant width.
    distance = abs(value) / max(gradient.length, 0.025)
    groove = math.exp(-(distance / 1.7) ** 2)
    shoulder = math.exp(-distance / 3.5)  # rounds the neighbouring gyri
    return 4.6 * groove + 1.8 * shoulder


def deform_unit_vertex(unit: Vector, side: str) -> Vector:
    """Map one unit-sphere vertex to a folded cortical hemisphere (metres)."""
    base = base_surface(unit, side)

    # Surface normal of the smooth shape, so folds are carved perpendicularly.
    u = unit.normalized()
    t1 = u.orthogonal().normalized()
    t2 = u.cross(t1)
    e = 0.01
    normal = (base_surface(u + t1 * e, side) - base_surface(u - t1 * e, side)).cross(
        base_surface(u + t2 * e, side) - base_surface(u - t2 * e, side)
    ).normalized()
    if normal.dot(base - Vector((-25.0, -4.0, 4.0))) < 0.0:
        normal.negate()

    y, z = base.y, base.z
    lateral = smoothstep(18.0, 42.0, -base.x)
    offset = Vector((0.0, 0.0, 0.0)) if side == "L" else Vector((1.7, 2.3, 0.9))

    sylvian_d = segment_distance(y, z, [(34, -20), (12, -11), (-12, -2), (-30, 12)])
    sylvian = lateral * math.exp(-(sylvian_d / 3.8) ** 2)
    central_y = y + 3.5 * math.sin(z * 0.16)
    central_d = segment_distance(central_y, z, [(17, 4), (6, 30), (-8, 50), (-14, 68)])
    central = smoothstep(8.0, 24.0, -base.x) * math.exp(-(central_d / 2.2) ** 2)

    # Shallower folding on the medial wall keeps it clear of the midline.
    medial = smoothstep(-12.0, -3.0, base.x)
    depth = sulcus_depth(base + offset) * (1.0 - 0.7 * medial)
    depth = max(depth, 13.0 * sylvian, 7.5 * central)

    position = base - normal * depth
    if side == "R":
        position.x = -position.x
    return position * 0.001


REGION_CENTERS = [
    (18.0, 72.0, 12.0),   # frontal_pole
    (46.0, 38.0, 28.0),   # dorsolateral_frontal
    (26.0, 38.0, -20.0),  # orbitofrontal
    (48.0, 3.0, 34.0),    # sensorimotor
    (38.0, -38.0, 36.0),  # superior_parietal
    (55.0, -34.0, 8.0),   # inferior_parietal
    (20.0, -78.0, 8.0),   # occipital
    (56.0, 8.0, -4.0),    # superior_temporal
    (50.0, -12.0, -30.0), # inferior_temporal
    (7.0, -5.0, 12.0),    # medial_cortical
]


def classify_region(position: Vector) -> int:
    """Classify a metre-scale vertex into a bilateral macro-region index 0..9.

    Regions are nearest-neighbour territories around hand-placed macroscopic
    centers in (lateral magnitude, anterior, superior) space. A low-frequency
    coordinate warp makes the boundaries organic while preserving contiguous,
    reproducible territories.
    """
    x = abs(position.x * 1000.0)
    y = position.y * 1000.0
    z = position.z * 1000.0

    xw = x + 2.5 * math.sin(y * 0.040) + 1.8 * math.sin(z * 0.060)
    yw = y + 5.0 * math.sin(z * 0.052) + 2.8 * math.sin(x * 0.071)
    zw = z + 4.0 * math.sin(y * 0.041) + 2.0 * math.sin(x * 0.057)

    best_index = 0
    best_distance = float("inf")
    for index, (cx, cy, cz) in enumerate(REGION_CENTERS):
        # x extent is narrower than the anterior/posterior extent, so each
        # axis gets its own weight. These weights intentionally favor broad,
        # contiguous territories over small fragmented patches.
        dx = (xw - cx) / 22.0
        dy = (yw - cy) / 29.0
        dz = (zw - cz) / 23.0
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


def relax_intersections(positions, faces, passes: int = 40):
    """Locally smooth only the places where tight folds pass through each other."""
    neighbours = [set() for _ in positions]
    for a, b, c in faces:
        neighbours[a].update((b, c))
        neighbours[b].update((a, c))
        neighbours[c].update((a, b))
    neighbours = [sorted(n) for n in neighbours]

    for _ in range(passes):
        tree = BVHTree.FromPolygons(positions, faces, all_triangles=True)
        bad = set()
        for i, j in tree.overlap(tree):
            if not set(faces[i]) & set(faces[j]):
                bad.update(faces[i] + faces[j])
        if not bad:
            break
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
    return positions


def create_hemisphere(
    name: str,
    side: str,
    topology_vertices: list[Vector],
    topology_faces: list[tuple[int, int, int]],
    material: bpy.types.Material,
) -> tuple[bpy.types.Object, dict[int, int]]:
    positions = [deform_unit_vertex(vertex, side) for vertex in topology_vertices]

    # Keep the icosphere winding on both sides. The deformation/export chain
    # already produces outward-facing normals; reversing the right shell turns
    # its exported normals inward.
    faces = topology_faces
    positions = relax_intersections(positions, faces)

    offset = 0 if side == "L" else 10
    # Classify the smooth surface so that folds do not fray region borders.
    labels = [
        offset + classify_region(base_surface(vertex, side) * 0.001) + 1
        for vertex in topology_vertices
    ]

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

    stats = {
        "node": name,
        "vertexCount": len(positions),
        "faceCount": len(faces),
        "labelRange": [offset + 1, offset + 10],
        "regionVertexCounts": {str(label): counts[label] for label in sorted(counts)},
        "boundsMillimetres": {
            "x": bounds(0),
            "y": bounds(1),
            "z": bounds(2),
        },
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
