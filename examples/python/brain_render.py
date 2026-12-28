"""Small dependency-free point-surface renderer used by the Python examples.

The renderer intentionally favors readability over realism. It uses the dense
vertices of the reference-derived meshes as a depth-sorted point surface rather
than rasterizing all 665k triangles in pure Python.
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path
from typing import Iterable, Mapping, Sequence

from brainthree import BrainAtlas, BrainMesh

CELL_W = 320
CELL_H = 260

VIEW_CONFIGS = {
    "left_lateral": ((-1.0, 0.0, 0.0), (0.0, 0.0, 1.0), "L"),
    "right_lateral": ((1.0, 0.0, 0.0), (0.0, 0.0, 1.0), "R"),
    "left_medial": ((1.0, 0.0, 0.0), (0.0, 0.0, 1.0), "L"),
    "right_medial": ((-1.0, 0.0, 0.0), (0.0, 0.0, 1.0), "R"),
    "superior": ((0.0, 0.0, 1.0), (0.0, 1.0, 0.0), "both"),
    "inferior": ((0.0, 0.0, -1.0), (0.0, 1.0, 0.0), "both"),
    "anterior": ((0.0, 1.0, 0.0), (0.0, 0.0, 1.0), "both"),
    "posterior": ((0.0, -1.0, 0.0), (0.0, 0.0, 1.0), "both"),
}

COLORMAPS = {
    "coolwarm": [
        (0x3B / 255, 0x4C / 255, 0xC0 / 255),
        (0x80 / 255, 0x93 / 255, 0xF1 / 255),
        (0xDD / 255, 0xDD / 255, 0xDD / 255),
        (0xF4 / 255, 0x98 / 255, 0x7A / 255),
        (0xB4 / 255, 0x04 / 255, 0x26 / 255),
    ],
    "viridis": [
        (0x44 / 255, 0x01 / 255, 0x54 / 255),
        (0x31 / 255, 0x68 / 255, 0x8E / 255),
        (0x1F / 255, 0x9E / 255, 0x89 / 255),
        (0x6E / 255, 0xCE / 255, 0x58 / 255),
        (0xFD / 255, 0xE7 / 255, 0x25 / 255),
    ],
    "plasma": [
        (0x0D / 255, 0x08 / 255, 0x87 / 255),
        (0x6A / 255, 0x00 / 255, 0xA8 / 255),
        (0xCC / 255, 0x47 / 255, 0x78 / 255),
        (0xF2 / 255, 0x84 / 255, 0x4B / 255),
        (0xFC / 255, 0xCE / 255, 0x25 / 255),
    ],
}

NAMED = {
    "red": (0.84, 0.10, 0.10),
    "blue": (0.08, 0.35, 0.78),
    "purple": (0.55, 0.18, 0.75),
    "green": (0.12, 0.62, 0.32),
    "orange": (0.95, 0.45, 0.08),
    "white": (1.0, 1.0, 1.0),
    "black": (0.0, 0.0, 0.0),
}


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def norm(v):
    length = math.sqrt(dot(v, v))
    if length < 1e-12:
        return (0.0, 0.0, 1.0)
    return (v[0] / length, v[1] / length, v[2] / length)


def parse_color(value):
    if isinstance(value, str):
        key = value.lower()
        if key in NAMED:
            return NAMED[key]
        if key.startswith("#") and len(key) == 7:
            return tuple(int(key[i : i + 2], 16) / 255.0 for i in (1, 3, 5))
        raise ValueError(f"unsupported color {value!r}")
    return tuple(float(v) for v in value[:3])


def colormap(name: str, t: float):
    stops = COLORMAPS.get(name, COLORMAPS["viridis"])
    t = min(1.0, max(0.0, t))
    scaled = t * (len(stops) - 1)
    index = min(len(stops) - 2, int(scaled))
    frac = scaled - index
    a, b = stops[index], stops[index + 1]
    return tuple(a[c] * (1.0 - frac) + b[c] * frac for c in range(3))


def write_png(path: str | Path, width: int, height: int, pixels: bytearray) -> None:
    def chunk(tag: bytes, payload: bytes) -> bytes:
        return (
            struct.pack(">I", len(payload))
            + tag
            + payload
            + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)
        )

    stride = width * 4
    payload = b"".join(
        b"\x00" + bytes(pixels[y * stride : (y + 1) * stride]) for y in range(height)
    )
    data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(payload, 6))
        + chunk(b"IEND", b"")
    )
    Path(path).write_bytes(data)


def resolve_layout(count: int) -> tuple[int, int]:
    if count <= 1:
        return (1, 1)
    if count <= 4:
        return (1, count)
    if count <= 6:
        return (2, 3)
    return (math.ceil(count / 4), 4)


def select_structures(
    atlas: BrainAtlas,
    *,
    systems: Iterable[str] | None = None,
    structures: Iterable[str] | None = None,
) -> list[BrainMesh]:
    if structures is not None:
        wanted = set(structures)
        missing = wanted.difference(atlas.structures_by_name)
        if missing:
            raise ValueError(f"unknown structures: {sorted(missing)}")
        return [mesh for mesh in atlas.structures if mesh.name in wanted]
    if systems is not None:
        wanted_systems = set(systems)
        return [mesh for mesh in atlas.structures if mesh.system in wanted_systems]
    return list(atlas.structures)


def values_by_region(atlas: BrainAtlas, data) -> dict[str, float]:
    if data is None:
        return {}
    if isinstance(data, Mapping):
        return {str(key): float(value) for key, value in data.items()}
    values = list(data)
    return {
        name: float(values[index]) if index < len(values) else math.nan
        for index, name in enumerate(atlas.region_names)
    }


def scalar_range(values: Iterable[float], explicit=None) -> tuple[float, float]:
    finite = [value for value in values if math.isfinite(value)]
    lo = min(finite) if finite else 0.0
    hi = max(finite) if finite else 1.0
    if explicit:
        lo = lo if explicit[0] is None else float(explicit[0])
        hi = hi if explicit[1] is None else float(explicit[1])
    return lo, hi


def color_for_value(value: float, vmin: float, vmax: float, cmap: str, fallback):
    if not math.isfinite(value) or vmax == vmin:
        return fallback
    return colormap(cmap, (value - vmin) / (vmax - vmin))


def _blend(pixels: bytearray, width: int, x: int, y: int, color, alpha: float):
    offset = (y * width + x) * 4
    inv = 1.0 - alpha
    pixels[offset] = int(pixels[offset] * inv + color[0] * 255.0 * alpha)
    pixels[offset + 1] = int(pixels[offset + 1] * inv + color[1] * 255.0 * alpha)
    pixels[offset + 2] = int(pixels[offset + 2] * inv + color[2] * 255.0 * alpha)
    pixels[offset + 3] = 255


def _disc(
    pixels: bytearray,
    zbuffer: list[float],
    width: int,
    height: int,
    x: float,
    y: float,
    z: float,
    color,
    radius: int,
    alpha: float,
    *,
    depth_test: bool = True,
):
    xi = int(round(x))
    yi = int(round(y))
    if xi < 0 or xi >= width or yi < 0 or yi >= height:
        return
    for oy in range(-radius, radius + 1):
        for ox in range(-radius, radius + 1):
            if ox * ox + oy * oy > radius * radius + 0.5:
                continue
            xx = xi + ox
            yy = yi + oy
            if xx < 0 or xx >= width or yy < 0 or yy >= height:
                continue
            index = yy * width + xx
            if depth_test and z < zbuffer[index]:
                continue
            zbuffer[index] = max(zbuffer[index], z) if depth_test else zbuffer[index]
            _blend(pixels, width, xx, yy, color, alpha)


def _line(
    pixels: bytearray,
    width: int,
    height: int,
    a,
    b,
    color,
    radius: int = 1,
    alpha: float = 1.0,
):
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    steps = max(1, int(math.ceil(max(abs(dx), abs(dy)) * 1.4)))
    for step in range(steps + 1):
        t = step / steps
        x = a[0] + dx * t
        y = a[1] + dy * t
        xi = int(round(x))
        yi = int(round(y))
        for oy in range(-radius, radius + 1):
            for ox in range(-radius, radius + 1):
                xx = xi + ox
                yy = yi + oy
                if 0 <= xx < width and 0 <= yy < height:
                    _blend(pixels, width, xx, yy, color, alpha)


class Camera:
    def __init__(self, points: Sequence[Sequence[float]], view: str, zoom: float, aspect: float):
        direction, up, _side = VIEW_CONFIGS[view]
        self.zaxis = norm(direction)
        self.xaxis = norm(cross(up, self.zaxis))
        self.yaxis = cross(self.zaxis, self.xaxis)
        mins = [min(p[i] for p in points) for i in range(3)]
        maxs = [max(p[i] for p in points) for i in range(3)]
        self.center = tuple((mins[i] + maxs[i]) / 2.0 for i in range(3))
        xs = []
        ys = []
        for point in points:
            rel = sub(point, self.center)
            xs.append(dot(rel, self.xaxis))
            ys.append(dot(rel, self.yaxis))
        self.half_w = (max(xs) - min(xs)) * 0.54 / zoom
        self.half_h = (max(ys) - min(ys)) * 0.54 / zoom
        if self.half_w / self.half_h > aspect:
            self.half_h = self.half_w / aspect
        else:
            self.half_w = self.half_h * aspect

    def project(self, point):
        rel = sub(point, self.center)
        return (dot(rel, self.xaxis), dot(rel, self.yaxis), dot(rel, self.zaxis))

    def screen(self, point, left: int, top: int, cell_w: int, cell_h: int):
        x, y, z = self.project(point)
        return (
            left + cell_w / 2.0 + (x / self.half_w) * (cell_w / 2.0),
            top + cell_h / 2.0 - (y / self.half_h) * (cell_h / 2.0),
            z,
        )


def mesh_vertices(mesh: BrainMesh):
    p = mesh.positions
    for index in range(0, len(p), 3):
        yield (p[index], p[index + 1], p[index + 2])


def draw_marker(projected, pixels, width, height, color, radius=3, alpha=1.0):
    dummy_z = [1e30] * (width * height)
    _disc(pixels, dummy_z, width, height, projected[0], projected[1], 0.0, color, radius, alpha, depth_test=False)


def render_brain_plot(
    atlas: BrainAtlas,
    output: str | Path,
    *,
    systems: Iterable[str] | None = None,
    structures: Iterable[str] | None = None,
    data=None,
    views=("left_lateral", "superior", "right_lateral"),
    cmap="coolwarm",
    vminmax=None,
    nan_color=(0.70, 0.70, 0.70),
    zoom=1.05,
    show_scaffold=False,
    scaffold_alpha=0.12,
    eeg=None,
    meg=None,
    fmri=None,
    fnirs=None,
    cell_width: int = CELL_W,
    cell_height: int = CELL_H,
):
    """Render a readable multimodal point-surface figure to PNG.

    Overlay dictionaries use the same coordinate conventions as the TypeScript
    API: atlas-centered anatomical RAS millimetres.
    """
    selected = select_structures(atlas, systems=systems, structures=structures)
    data_values = values_by_region(atlas, data)
    overlay_values = []
    if eeg:
        overlay_values.extend(sensor.get("value", math.nan) for sensor in eeg.get("electrodes", []))
    if meg:
        overlay_values.extend(sensor.get("value", math.nan) for sensor in meg.get("sensors", []))
    if fmri:
        overlay_values.extend(fmri.get("values", []))
    if fnirs:
        overlay_values.extend(channel.get("value", math.nan) for channel in fnirs.get("channels", []))
    vmin, vmax = scalar_range([*data_values.values(), *overlay_values], vminmax)

    rows, cols = resolve_layout(len(views))
    width = cols * cell_width
    height = rows * cell_height
    pixels = bytearray(b"\xff" * width * height * 4)

    for view_index, view in enumerate(views):
        if view not in VIEW_CONFIGS:
            raise ValueError(f"unknown view {view!r}")
        row = view_index // cols
        col = view_index % cols
        left = col * cell_width
        top = row * cell_height
        side = VIEW_CONFIGS[view][2]
        visible = [
            mesh
            for mesh in selected
            if side == "both" or mesh.hemisphere in {side, "M"}
        ]
        frame_points = [vertex for mesh in visible for vertex in mesh_vertices(mesh)]
        if show_scaffold:
            frame_points.extend(mesh_vertices(atlas.scaffolds[0]))
        if not frame_points:
            continue
        camera = Camera(frame_points, view, zoom, cell_width / cell_height)
        zbuffer = [-1e30] * (cell_width * cell_height)
        cell_pixels = bytearray(b"\xff" * cell_width * cell_height * 4)

        def screen(point):
            return camera.screen(point, 0, 0, cell_width, cell_height)

        # Anatomical point surface, depth tested.
        for mesh in visible:
            if data_values:
                color = color_for_value(
                    data_values.get(mesh.name, math.nan), vmin, vmax, cmap, nan_color
                )
            else:
                color = mesh.colors[:3]
            radius = 1
            for point in mesh_vertices(mesh):
                x, y, z = screen(point)
                _disc(cell_pixels, zbuffer, cell_width, cell_height, x, y, z, color, radius, 1.0)

        # Transparent scalp scaffold after anatomy: front shell tints anatomy,
        # while the rear shell remains hidden by depth.
        if show_scaffold:
            scaffold = atlas.scaffolds[0]
            tint = (0.72, 0.66, 0.60)
            for point in mesh_vertices(scaffold):
                x, y, z = screen(point)
                _disc(cell_pixels, zbuffer, cell_width, cell_height, x, y, z, tint, 2, scaffold_alpha)

        def projected_sensor(point):
            x, y, _z = screen(point)
            return (x, y)

        if fmri:
            points = fmri.get("points", [])
            values = fmri.get("values", [])
            for index, point in enumerate(points):
                value = values[index] if index < len(values) else math.nan
                color = color_for_value(value, vmin, vmax, cmap, parse_color("red"))
                draw_marker(projected_sensor(point), cell_pixels, cell_width, cell_height, color, 2, 0.95)

        if eeg:
            electrodes = eeg.get("electrodes", [])
            for index, sensor in enumerate(electrodes):
                value = sensor.get("value", math.nan)
                color = color_for_value(value, vmin, vmax, cmap, parse_color("blue"))
                draw_marker(projected_sensor(sensor["position"]), cell_pixels, cell_width, cell_height, color, 3, 1.0)

        if meg:
            sensors = meg.get("sensors", [])
            for sensor in sensors:
                color = color_for_value(sensor.get("value", math.nan), vmin, vmax, cmap, parse_color("purple"))
                xy = projected_sensor(sensor["position"])
                orientation = sensor.get("orientation")
                if orientation:
                    length = meg.get("orientation_length", 10.0)
                    direction = norm(orientation)
                    end = tuple(sensor["position"][axis] + direction[axis] * length for axis in range(3))
                    _line(cell_pixels, cell_width, cell_height, xy, projected_sensor(end), (0.12, 0.12, 0.12), 0, 0.8)
                draw_marker(xy, cell_pixels, cell_width, cell_height, color, 3, 1.0)

        if fnirs:
            sources = fnirs.get("sources", [])
            detectors = fnirs.get("detectors", [])

            def node(nodes, key):
                if isinstance(key, int):
                    return nodes[key]
                return next(item for item in nodes if item.get("name") == key)

            for channel in fnirs.get("channels", []):
                source = node(sources, channel.get("source", 0))
                detector = node(detectors, channel.get("detector", 0))
                color = color_for_value(channel.get("value", math.nan), vmin, vmax, cmap, parse_color("green"))
                _line(
                    cell_pixels,
                    cell_width,
                    cell_height,
                    projected_sensor(source["position"]),
                    projected_sensor(detector["position"]),
                    color,
                    1,
                    0.85,
                )
            for source in sources:
                draw_marker(projected_sensor(source["position"]), cell_pixels, cell_width, cell_height, parse_color("red"), 3, 1.0)
            for detector in detectors:
                draw_marker(projected_sensor(detector["position"]), cell_pixels, cell_width, cell_height, parse_color("blue"), 3, 1.0)

        # Composite the cell into the figure.
        for yy in range(cell_height):
            src = yy * cell_width * 4
            dst = ((top + yy) * width + left) * 4
            pixels[dst : dst + cell_width * 4] = cell_pixels[src : src + cell_width * 4]

    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    write_png(output, width, height, pixels)
    return output
