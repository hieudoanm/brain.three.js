"""Minimal dependency-free glTF Binary (GLB) reader used by brainthree."""

from __future__ import annotations

import json
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Any

_COMPONENT_FORMATS = {
    5120: ("b", 1),  # BYTE
    5121: ("B", 1),  # UNSIGNED_BYTE
    5122: ("h", 2),  # SHORT
    5123: ("H", 2),  # UNSIGNED_SHORT
    5125: ("I", 4),  # UNSIGNED_INT
    5126: ("f", 4),  # FLOAT
}

_COMPONENT_COUNTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


@dataclass(frozen=True)
class GlbAccessor:
    values: tuple[int | float, ...]
    count: int
    components: int
    component_type: int
    normalized: bool = False


@dataclass(frozen=True)
class GlbDocument:
    json: dict[str, Any]
    binary: bytes

    @classmethod
    def from_bytes(cls, payload: bytes) -> "GlbDocument":
        if len(payload) < 20:
            raise ValueError("GLB payload is too short")
        magic, version, declared_length = struct.unpack_from("<III", payload, 0)
        if magic != 0x46546C67:
            raise ValueError("not a GLB file (missing glTF magic)")
        if version != 2:
            raise ValueError(f"unsupported glTF version {version}")
        if declared_length != len(payload):
            raise ValueError("GLB length header does not match file size")

        json_length, json_type = struct.unpack_from("<II", payload, 12)
        if json_type != 0x4E4F534A:
            raise ValueError("first GLB chunk is not JSON")
        json_start = 20
        json_end = json_start + json_length
        document = json.loads(payload[json_start:json_end].decode("utf-8"))

        if json_end + 8 > len(payload):
            raise ValueError("GLB is missing its binary chunk")
        bin_length, bin_type = struct.unpack_from("<II", payload, json_end)
        if bin_type != 0x004E4942:
            raise ValueError("second GLB chunk is not BIN")
        binary = payload[json_end + 8 : json_end + 8 + bin_length]
        if len(binary) != bin_length:
            raise ValueError("GLB binary chunk is truncated")
        return cls(json=document, binary=binary)

    @classmethod
    def read(cls, path: str | Path) -> "GlbDocument":
        return cls.from_bytes(Path(path).read_bytes())

    def accessor(self, index: int) -> GlbAccessor:
        accessors = self.json.get("accessors", [])
        buffer_views = self.json.get("bufferViews", [])
        try:
            accessor = accessors[index]
            view = buffer_views[accessor["bufferView"]]
        except (IndexError, KeyError) as exc:
            raise ValueError(f"invalid GLB accessor index {index}") from exc

        component_type = accessor["componentType"]
        try:
            fmt, component_size = _COMPONENT_FORMATS[component_type]
            components = _COMPONENT_COUNTS[accessor["type"]]
        except KeyError as exc:
            raise ValueError(f"unsupported GLB accessor format for index {index}") from exc

        count = accessor["count"]
        tight_stride = component_size * components
        stride = view.get("byteStride", tight_stride)
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        values: list[int | float] = []
        for item in range(count):
            offset = start + item * stride
            for component in range(components):
                values.append(
                    struct.unpack_from(
                        f"<{fmt}", self.binary, offset + component * component_size
                    )[0]
                )
        return GlbAccessor(
            values=tuple(values),
            count=count,
            components=components,
            component_type=component_type,
            normalized=bool(accessor.get("normalized", False)),
        )
