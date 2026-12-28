"""Shared-model loading for brain.three.js Python consumers."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from .glb import GlbDocument

CoordinateSystem = Literal["gltf", "anatomical-mm"]


@dataclass(frozen=True)
class BrainRegion:
    id: int
    name: str
    base_name: str
    hemisphere: str
    system: str
    color: tuple[float, float, float]
    ontology_id: str | None = None
    centroid_mm: tuple[float, float, float] | None = None
    vertex_count: int | None = None
    face_count: int | None = None
    closed_edge_manifold: bool | None = None
    metadata: dict[str, Any] | None = None


@dataclass(frozen=True)
class BrainMesh:
    node_name: str
    role: Literal["anatomical_structure", "scalp_scaffold"]
    region_id: int
    name: str
    base_name: str
    hemisphere: str
    system: str
    positions: tuple[float, ...]
    faces: tuple[int, ...]
    labels: tuple[int, ...]
    colors: tuple[float, ...]
    ontology_id: str | None = None

    @property
    def vertex_count(self) -> int:
        return len(self.positions) // 3

    @property
    def face_count(self) -> int:
        return len(self.faces) // 3


@dataclass(frozen=True)
class BrainAtlas:
    id: str
    version: str
    metadata: dict[str, Any]
    regions: tuple[BrainRegion, ...]
    structures: tuple[BrainMesh, ...]
    scaffolds: tuple[BrainMesh, ...]

    @property
    def region_names(self) -> list[str]:
        return [region.name for region in self.regions]

    @property
    def structures_by_name(self) -> dict[str, BrainMesh]:
        return {structure.name: structure for structure in self.structures}

    @property
    def regions_by_name(self) -> dict[str, BrainRegion]:
        return {region.name: region for region in self.regions}


def default_brain_path() -> Path:
    """Find the packaged consolidated brain model or monorepo source artifact."""
    env = os.environ.get("BRAINTHREE_MODELS")
    if env:
        root = Path(env).expanduser()
        candidates = [root, root / "atlases" / "brain.glb", root / "brain.glb"]
        for candidate in candidates:
            if candidate.is_file():
                return candidate.resolve()
        raise FileNotFoundError(f"BRAINTHREE_MODELS does not contain brain.glb: {root}")

    here = Path(__file__).resolve()
    packaged = here.parent / "assets" / "models" / "brain.glb"
    if packaged.is_file():
        return packaged

    for parent in here.parents:
        for candidate in (
            parent / "packages" / "models" / "atlases" / "brain.glb",
            parent / "models" / "atlases" / "brain.glb",
        ):
            if candidate.is_file():
                return candidate
    raise FileNotFoundError(
        "could not find the packaged brain.glb asset or "
        "packages/models/atlases/brain.glb; "
        "pass a path explicitly or set BRAINTHREE_MODELS"
    )


def _brain_regions(metadata: dict[str, Any]) -> tuple[BrainRegion, ...]:
    regions = []
    for item in metadata.get("regions", []):
        centroid = item.get("centroidMillimetres")
        regions.append(
            BrainRegion(
                id=int(item["id"]),
                name=str(item["name"]),
                base_name=str(item.get("baseName", item["name"])),
                hemisphere=str(item.get("hemisphere", "")),
                system=str(item.get("system", "")),
                color=tuple(float(c) for c in item.get("color", (1.0, 1.0, 1.0)))[:3],
                ontology_id=item.get("ontologyId") if isinstance(item.get("ontologyId"), str) else None,
                centroid_mm=tuple(float(c) for c in centroid)[:3] if isinstance(centroid, list) else None,
                vertex_count=int(item["vertexCount"]) if "vertexCount" in item else None,
                face_count=int(item["faceCount"]) if "faceCount" in item else None,
                closed_edge_manifold=item.get("closedEdgeManifold") if isinstance(item.get("closedEdgeManifold"), bool) else None,
                metadata=dict(item),
            )
        )
    return tuple(regions)


def load_brain_glb(
    path: str | Path,
    *,
    coordinate_system: CoordinateSystem = "anatomical-mm",
) -> BrainAtlas:
    """Load the consolidated brain.three.js multimodal whole-brain GLB.

    Structures and scaffolds are exposed as separate triangle meshes. The
    default coordinate system is atlas-centered anatomical RAS millimetres `(x right,
    y anterior, z superior)`, matching the atlas multimodal metadata.
    """
    if coordinate_system not in {"gltf", "anatomical-mm"}:
        raise ValueError("coordinate_system must be 'gltf' or 'anatomical-mm'")

    document = GlbDocument.read(path)
    nodes = document.json.get("nodes", [])
    metadata_node = next(
        (node for node in nodes if isinstance(node.get("extras", {}).get("atlasJson"), str)),
        None,
    )
    if metadata_node is None:
        raise ValueError("GLB does not contain brain.three.js atlas metadata")
    metadata = json.loads(metadata_node["extras"]["atlasJson"])
    regions = _brain_regions(metadata)
    region_by_id = {region.id: region for region in regions}
    label_attribute = metadata.get("labelAttribute", "_REGION")
    color_attribute = metadata.get("colorAttribute", "COLOR_0")

    structures: list[BrainMesh] = []
    scaffolds: list[BrainMesh] = []
    for node in nodes:
        if "mesh" not in node:
            continue
        primitive = document.json["meshes"][node["mesh"]]["primitives"][0]
        attributes = primitive["attributes"]
        position_accessor = document.accessor(attributes["POSITION"])
        label_accessor = document.accessor(attributes[label_attribute])
        color_accessor = document.accessor(attributes[color_attribute])
        index_accessor = document.accessor(primitive["indices"])
        if position_accessor.components != 3:
            raise ValueError(f"{node.get('name', 'mesh')} POSITION is not VEC3")
        if label_accessor.count != position_accessor.count:
            raise ValueError(f"{node.get('name', 'mesh')} region-label count mismatch")
        if color_accessor.count != position_accessor.count or color_accessor.components < 3:
            raise ValueError(f"{node.get('name', 'mesh')} color count mismatch")

        raw = position_accessor.values
        positions: list[float] = []
        if coordinate_system == "anatomical-mm":
            scale = float(metadata.get("suggestedNeuroimagingScale", 1000.0))
            for index in range(position_accessor.count):
                x, y, z = raw[index * 3 : index * 3 + 3]
                positions.extend((float(x) * scale, float(-z) * scale, float(y) * scale))
        else:
            positions = [float(value) for value in raw]

        colors: list[float] = []
        for index in range(color_accessor.count):
            offset = index * color_accessor.components
            colors.extend(
                (
                    float(color_accessor.values[offset]),
                    float(color_accessor.values[offset + 1]),
                    float(color_accessor.values[offset + 2]),
                    float(color_accessor.values[offset + 3]) if color_accessor.components >= 4 else 1.0,
                )
            )

        extras = node.get("extras", {})
        role = "scalp_scaffold" if extras.get("role") == "scalp_scaffold" else "anatomical_structure"
        region_id = int(extras.get("regionId", 0))
        region = region_by_id.get(region_id)
        mesh = BrainMesh(
            node_name=str(node.get("name", "mesh")),
            role=role,
            region_id=region_id,
            name=(
                str(extras.get("scaffoldName", "M_scalp_surface"))
                if role == "scalp_scaffold"
                else str(extras.get("regionName", region.name if region else "Unknown"))
            ),
            base_name=(
                str(extras.get("scaffoldName", "M_scalp_surface"))
                if role == "scalp_scaffold"
                else str(extras.get("baseName", region.base_name if region else "Unknown"))
            ),
            hemisphere=str(extras.get("hemisphere", region.hemisphere if region else "M")),
            system=str(extras.get("system", region.system if region else "modality_scaffold")),
            positions=tuple(positions),
            faces=tuple(int(value) for value in index_accessor.values),
            labels=tuple(int(round(float(value))) for value in label_accessor.values),
            colors=tuple(colors),
            ontology_id=extras.get("ontologyId") if isinstance(extras.get("ontologyId"), str) else None,
        )
        if role == "scalp_scaffold":
            scaffolds.append(mesh)
        else:
            structures.append(mesh)

    if not structures:
        raise ValueError("brain GLB contains no anatomical structures")

    return BrainAtlas(
        id=str(metadata.get("id", Path(path).stem)),
        version=str(metadata.get("version", "unknown")),
        metadata=metadata,
        regions=regions,
        structures=tuple(structures),
        scaffolds=tuple(scaffolds),
    )


def load_brain(
    path: str | Path | None = None,
    *,
    coordinate_system: CoordinateSystem = "anatomical-mm",
) -> BrainAtlas:
    """Load the packaged consolidated multimodal brain atlas."""
    return load_brain_glb(path or default_brain_path(), coordinate_system=coordinate_system)
