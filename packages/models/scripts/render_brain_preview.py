#!/usr/bin/env python3
"""Render a deterministic Blender preview for brain.glb."""

from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_GLB = ROOT / "atlases" / "brain.glb"
DEFAULT_OUT = ROOT / "atlases" / "brain-preview.png"


def glb_json(path: Path) -> dict:
    payload = path.read_bytes()
    json_length, json_type = struct.unpack_from("<II", payload, 12)
    if json_type != 0x4E4F534A:
        raise RuntimeError("first GLB chunk is not JSON")
    return json.loads(payload[20 : 20 + json_length].decode("utf-8"))


def material_for(name: str, color) -> bpy.types.Material:
    material = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1.0)
    material.use_nodes = True
    if material.node_tree:
        principled = material.node_tree.nodes.get("Principled BSDF")
        if principled:
            principled.inputs["Base Color"].default_value = (*color, 1.0)
            principled.inputs["Roughness"].default_value = 0.72
            principled.inputs["Metallic"].default_value = 0.0
    return material


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    glb = Path(argv[0]) if len(argv) > 0 else DEFAULT_GLB
    out = Path(argv[1]) if len(argv) > 1 else DEFAULT_OUT

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))

    document = glb_json(glb)
    root = document["nodes"][0]
    metadata = json.loads(root["extras"]["atlasJson"])
    colors = {f"Structure_{region['name']}": region["color"] for region in metadata["regions"]}

    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        canonical = obj.name.split(".")[0].removesuffix("_geometry")
        if canonical.startswith("Modality_"):
            obj.hide_render = True
            continue
        color = colors.get(canonical, [0.7, 0.7, 0.7])
        material = material_for(canonical, color)
        obj.data.materials.clear()
        obj.data.materials.append(material)
        for polygon in obj.data.polygons:
            polygon.use_smooth = True

    scene = bpy.context.scene
    try:
        scene.render.engine = "BLENDER_EEVEE"
    except Exception:
        scene.render.engine = "BLENDER_WORKBENCH"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 760
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("brain_world")
    scene.world.color = (0.025, 0.025, 0.035)

    target = Vector((0.0, 0.0, 0.0))
    bpy.ops.object.camera_add(location=(-0.31, 0.12, 0.10))
    camera = bpy.context.active_object
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 58
    scene.camera = camera

    for location, energy, size in (
        ((-0.18, 0.16, 0.25), 2.6, 0.12),
        ((-0.25, -0.16, 0.02), 0.45, 0.35),
        ((0.10, -0.18, 0.18), 1.8, 0.18),
    ):
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.active_object
        light.data.energy = energy
        light.data.shape = "DISK"
        light.data.size = size
        light.rotation_euler = (target - light.location).to_track_quat("-Z", "Y").to_euler()

    out.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    print(f"preview: {out}")


if __name__ == "__main__":
    main()
