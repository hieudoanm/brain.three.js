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
class AtlasRegion:
    id: int
    name: str
    base_name: str
    hemisphere: str
    color: tuple[float, float, float]


@dataclass(frozen=True)
class HemisphereMesh:
    hemisphere: str
    positions: tuple[float, ...]
    faces: tuple[int, ...]
    labels: tuple[int, ...]

    @property
    def vertex_count(self) -> int:
        return len(self.positions) // 3

    @property
    def face_count(self) -> int:
        return len(self.faces) // 3


@dataclass(frozen=True)
class CorticalAtlas:
    id: str
    version: str
    metadata: dict[str, Any]
    regions: tuple[AtlasRegion, ...]
    hemispheres: dict[str, HemisphereMesh]

    @property
    def region_names(self) -> list[str]:
        return [region.name for region in self.regions]


def default_brainthree20_path() -> Path:
    """Find the packaged model, falling back to the monorepo source artifact."""
    env = os.environ.get("BRAINTHREE_MODELS")
    if env:
        root = Path(env).expanduser()
        candidates = [root, root / "atlases" / "brainthree20.glb", root / "brainthree20.glb"]
        for candidate in candidates:
            if candidate.is_file():
                return candidate.resolve()
        raise FileNotFoundError(f"BRAINTHREE_MODELS does not contain brainthree20.glb: {root}")

    here = Path(__file__).resolve()
    packaged = here.parent / "assets" / "models" / "brainthree20.glb"
    if packaged.is_file():
        return packaged

    for parent in here.parents:
        for candidate in (
            parent / "packages" / "models" / "atlases" / "brainthree20.glb",
            parent / "models" / "atlases" / "brainthree20.glb",
        ):
            if candidate.is_file():
                return candidate
    raise FileNotFoundError(
        "could not find the packaged brainthree20.glb asset or "
        "packages/models/atlases/brainthree20.glb; "
        "pass a path explicitly or set BRAINTHREE_MODELS"
    )


def _atlas_regions(metadata: dict[str, Any]) -> tuple[AtlasRegion, ...]:
    regions = []
    for item in metadata.get("regions", []):
        regions.append(
            AtlasRegion(
                id=int(item["id"]),
                name=str(item["name"]),
                base_name=str(item.get("baseName", item["name"])),
                hemisphere=str(item.get("hemisphere", "")),
                color=tuple(float(c) for c in item.get("color", (1.0, 1.0, 1.0)))[:3],
            )
        )
    return tuple(regions)


def load_cortical_glb(
    path: str | Path,
    *,
    coordinate_system: CoordinateSystem = "anatomical-mm",
) -> CorticalAtlas:
    """Load a brain.three.js cortical-atlas GLB.

    `gltf` returns coordinates exactly as stored by the glTF exporter (metres,
    Y-up). `anatomical-mm` applies the inverse Blender→glTF axis conversion and
    the atlas metadata scale, yielding brain.three.js neuroimaging coordinates
    `(x lateral, y anterior, z superior)` in millimetres.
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
    regions = _atlas_regions(metadata)

    hemispheres: dict[str, HemisphereMesh] = {}
    for node in nodes:
        if "mesh" not in node:
            continue
        hemisphere = node.get("extras", {}).get("hemisphere")
        if hemisphere not in {"L", "R"}:
            continue
        primitive = document.json["meshes"][node["mesh"]]["primitives"][0]
        attributes = primitive["attributes"]
        position_accessor = document.accessor(attributes["POSITION"])
        label_accessor = document.accessor(attributes[metadata.get("labelAttribute", "_REGION")])
        index_accessor = document.accessor(primitive["indices"])

        if position_accessor.components != 3:
            raise ValueError(f"{node.get('name', 'mesh')} POSITION is not VEC3")
        if label_accessor.count != position_accessor.count:
            raise ValueError(f"{node.get('name', 'mesh')} region-label count mismatch")

        raw = position_accessor.values
        positions: list[float] = []
        if coordinate_system == "anatomical-mm":
            scale = float(metadata.get("suggestedNeuroimagingScale", 1000.0))
            for index in range(position_accessor.count):
                x, y, z = raw[index * 3 : index * 3 + 3]
                positions.extend((float(x) * scale, float(-z) * scale, float(y) * scale))
        else:
            positions = [float(value) for value in raw]

        faces = tuple(int(value) for value in index_accessor.values)
        labels = tuple(int(round(float(value))) for value in label_accessor.values)
        hemispheres[hemisphere] = HemisphereMesh(
            hemisphere=hemisphere,
            positions=tuple(positions),
            faces=faces,
            labels=labels,
        )

    if set(hemispheres) != {"L", "R"}:
        raise ValueError("GLB must contain both L and R hemisphere meshes")

    return CorticalAtlas(
        id=str(metadata.get("id", Path(path).stem)),
        version=str(metadata.get("version", "unknown")),
        metadata=metadata,
        regions=regions,
        hemispheres=hemispheres,
    )


def load_brainthree20(
    path: str | Path | None = None,
    *,
    coordinate_system: CoordinateSystem = "anatomical-mm",
) -> CorticalAtlas:
    """Load the packaged brainthree20 cortical atlas."""
    return load_cortical_glb(
        path or default_brainthree20_path(), coordinate_system=coordinate_system
    )
