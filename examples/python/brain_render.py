"""Small dependency-free software surface renderer used by the Python examples.

The renderer rasterizes mesh triangles with a z-buffer and simple directional
shading. It is intentionally self-contained: rendering is slower than a GPU or a
scientific plotting package, but the examples need only Python's standard
library and the shared ``brain.glb`` artifact.
"""

from __future__ import annotations

import math
import struct
from itertools import chain
import zlib
from pathlib import Path
from typing import Iterable, Mapping

from brainthree import BrainAtlas, BrainMesh

CELL_W = 420
CELL_H = 320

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
            if depth_test:
                if z < zbuffer[index]:
                    continue
                zbuffer[index] = max(zbuffer[index], z)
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
    def __init__(self, points: Iterable[Sequence[float]], view: str, zoom: float, aspect: float):
        direction, up, _side = VIEW_CONFIGS[view]
        self.zaxis = norm(direction)
        self.xaxis = norm(cross(up, self.zaxis))
        self.yaxis = cross(self.zaxis, self.xaxis)
        mins = [math.inf, math.inf, math.inf]
        maxs = [-math.inf, -math.inf, -math.inf]
        min_x = math.inf
        max_x = -math.inf
        min_y = math.inf
        max_y = -math.inf
        for point in points:
            for axis in range(3):
                mins[axis] = min(mins[axis], point[axis])
                maxs[axis] = max(maxs[axis], point[axis])
            projected_x = dot(point, self.xaxis)
            projected_y = dot(point, self.yaxis)
            min_x = min(min_x, projected_x)
            max_x = max(max_x, projected_x)
            min_y = min(min_y, projected_y)
            max_y = max(max_y, projected_y)
        self.center = tuple((mins[i] + maxs[i]) / 2.0 for i in range(3))
        self.half_w = (max_x - min_x) * 0.54 / zoom
        self.half_h = (max_y - min_y) * 0.54 / zoom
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


def shade_color(color, factor: float):
    return tuple(min(1.0, max(0.0, channel * factor)) for channel in color[:3])


def raster_mesh(
    pixels: bytearray,
    zbuffer: list[float],
    camera: Camera,
    mesh: BrainMesh,
    color,
    width: int,
    height: int,
    *,
    alpha: float = 1.0,
    write_depth: bool = True,
    shaded: bool = True,
    shade_strength: float = 0.28,
):
    """Rasterize one triangle mesh into a cell using incremental barycentric
    coordinates and back-face culling."""
    positions = mesh.positions
    faces = mesh.faces
    projected = [
        camera.screen(
            (positions[index], positions[index + 1], positions[index + 2]),
            0,
            0,
            width,
            height,
        )
        for index in range(0, len(positions), 3)
    ]
    zaxis = camera.zaxis
    inv_alpha = 1.0 - alpha

    for face_index in range(0, len(faces), 3):
        ia = faces[face_index] * 3
        ib = faces[face_index + 1] * 3
        ic = faces[face_index + 2] * 3
        ax, ay, az = projected[faces[face_index]]
        bx, by, bz = projected[faces[face_index + 1]]
        cx, cy, cz = projected[faces[face_index + 2]]

        ux = positions[ib] - positions[ia]
        uy = positions[ib + 1] - positions[ia + 1]
        uz = positions[ib + 2] - positions[ia + 2]
        vx = positions[ic] - positions[ia]
        vy = positions[ic + 1] - positions[ia + 1]
        vz = positions[ic + 2] - positions[ia + 2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        normal_length = math.sqrt(nx * nx + ny * ny + nz * nz)
        if normal_length < 1e-12:
            continue
        facing = (nx * zaxis[0] + ny * zaxis[1] + nz * zaxis[2]) / normal_length
        if facing <= 0.0:
            continue

        minx = max(0, int(math.floor(min(ax, bx, cx))))
        maxx = min(width - 1, int(math.ceil(max(ax, bx, cx))))
        miny = max(0, int(math.floor(min(ay, by, cy))))
        maxy = min(height - 1, int(math.ceil(max(ay, by, cy))))
        if minx > maxx or miny > maxy:
            continue
        denominator = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(denominator) < 1e-10:
            continue

        brightness = 1.0 - shade_strength * (1.0 - facing) if shaded else 1.0
        shaded_color = shade_color(color, brightness)
        red = int(shaded_color[0] * 255.0)
        green = int(shaded_color[1] * 255.0)
        blue = int(shaded_color[2] * 255.0)

        w0_dx = (by - cy) / denominator
        w0_dy = (cx - bx) / denominator
        w1_dx = (cy - ay) / denominator
        w1_dy = (ax - cx) / denominator
        for yy in range(miny, maxy + 1):
            py = yy + 0.5
            row = yy * width
            px = minx + 0.5
            w0 = w0_dx * (px - cx) + w0_dy * (py - cy)
            w1 = w1_dx * (px - cx) + w1_dy * (py - cy)
            for xx in range(minx, maxx + 1):
                w2 = 1.0 - w0 - w1
                if w0 >= -1e-7 and w1 >= -1e-7 and w2 >= -1e-7:
                    depth = w0 * az + w1 * bz + w2 * cz
                    index = row + xx
                    if depth > zbuffer[index]:
                        if write_depth:
                            zbuffer[index] = depth
                        offset = index * 4
                        if alpha >= 1.0:
                            pixels[offset] = red
                            pixels[offset + 1] = green
                            pixels[offset + 2] = blue
                            pixels[offset + 3] = 255
                        else:
                            pixels[offset] = int(pixels[offset] * inv_alpha + red * alpha)
                            pixels[offset + 1] = int(pixels[offset + 1] * inv_alpha + green * alpha)
                            pixels[offset + 2] = int(pixels[offset + 2] * inv_alpha + blue * alpha)
                            pixels[offset + 3] = 255
                w0 += w0_dx
                w1 += w1_dx


def draw_marker(
    projected,
    pixels,
    width,
    height,
    color,
    radius=3,
    alpha=1.0,
    *,
    zbuffer: list[float] | None = None,
):
    if zbuffer is None:
        _disc(pixels, [], width, height, projected[0], projected[1], 0.0, color, radius, alpha, depth_test=False)
    else:
        _disc(
            pixels,
            zbuffer,
            width,
            height,
            projected[0],
            projected[1],
            projected[2] if len(projected) > 2 else 0.0,
            color,
            radius,
            alpha,
            depth_test=True,
        )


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
    scaffold_alpha=0.16,
    eeg=None,
    meg=None,
    fmri=None,
    fnirs=None,
    cell_width: int = CELL_W,
    cell_height: int = CELL_H,
):
    """Render a shaded multimodal triangle-surface figure to PNG.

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
        frame_points = chain.from_iterable(mesh_vertices(mesh) for mesh in visible)
        if show_scaffold:
            frame_points = chain(frame_points, mesh_vertices(atlas.scaffolds[0]))
        if not frame_points:
            continue
        camera = Camera(frame_points, view, zoom, cell_width / cell_height)
        zbuffer = [-1e30] * (cell_width * cell_height)
        cell_pixels = bytearray(b"\xff" * cell_width * cell_height * 4)

        def screen(point):
            return camera.screen(point, 0, 0, cell_width, cell_height)

        # Anatomical triangle surfaces, depth-tested and shaded. This is the
        # slow part of the dependency-free renderer, but produces continuous
        # anatomical surfaces rather than a sparse point cloud.
        for mesh in visible:
            if data_values:
                color = color_for_value(
                    data_values.get(mesh.name, math.nan), vmin, vmax, cmap, nan_color
                )
            else:
                color = mesh.colors[:3]
            raster_mesh(
                cell_pixels,
                zbuffer,
                camera,
                mesh,
                color,
                cell_width,
                cell_height,
            )

        # Transparent scalp scaffold after anatomy. Only camera-facing scaffold
        # triangles are rasterized; they tint the anatomy without replacing its
        # depth buffer, while the rear shell remains hidden.
        if show_scaffold:
            raster_mesh(
                cell_pixels,
                zbuffer,
                camera,
                atlas.scaffolds[0],
                (0.72, 0.66, 0.60),
                cell_width,
                cell_height,
                alpha=scaffold_alpha,
                write_depth=False,
                shaded=True,
                shade_strength=0.12,
            )

        def projected_sensor(point):
            return screen(point)

        marker_scale = max(1.0, cell_width / 320.0)
        fmri_radius = max(3, int(round(3 * marker_scale)))
        sensor_radius = max(3, int(round(3 * marker_scale)))

        if fmri:
            points = fmri.get("points", [])
            values = fmri.get("values", [])
            for index, point in enumerate(points):
                value = values[index] if index < len(values) else math.nan
                color = color_for_value(value, vmin, vmax, cmap, parse_color("red"))
                draw_marker(projected_sensor(point), cell_pixels, cell_width, cell_height, color, fmri_radius, 0.95, zbuffer=zbuffer)

        if eeg:
            electrodes = eeg.get("electrodes", [])
            for index, sensor in enumerate(electrodes):
                value = sensor.get("value", math.nan)
                color = color_for_value(value, vmin, vmax, cmap, parse_color("blue"))
                draw_marker(projected_sensor(sensor["position"]), cell_pixels, cell_width, cell_height, color, sensor_radius, 1.0)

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
                    _line(cell_pixels, cell_width, cell_height, xy, projected_sensor(end), (0.12, 0.12, 0.12), 1, 0.8)
                draw_marker(xy, cell_pixels, cell_width, cell_height, color, sensor_radius, 1.0)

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
                draw_marker(projected_sensor(source["position"]), cell_pixels, cell_width, cell_height, parse_color("red"), sensor_radius, 1.0)
            for detector in detectors:
                draw_marker(projected_sensor(detector["position"]), cell_pixels, cell_width, cell_height, parse_color("blue"), sensor_radius, 1.0)

        # Composite the cell into the figure.
        for yy in range(cell_height):
            src = yy * cell_width * 4
            dst = ((top + yy) * width + left) * 4
            pixels[dst : dst + cell_width * 4] = cell_pixels[src : src + cell_width * 4]

    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    write_png(output, width, height, pixels)
    return output
