"""Small dependency-free surface renderer used by the Python examples."""

from __future__ import annotations

import math
import struct
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping, Sequence

from brainthree import CorticalAtlas, HemisphereMesh

CELL_W = 400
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

NAMED_COLORS = {
    "black": (0.0, 0.0, 0.0),
    "white": (1.0, 1.0, 1.0),
    "red": (0.86, 0.08, 0.08),
    "gray": (0.5, 0.5, 0.5),
    "grey": (0.5, 0.5, 0.5),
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
        (0x48 / 255, 0x28 / 255, 0x78 / 255),
        (0x3F / 255, 0x47 / 255, 0x88 / 255),
        (0x31 / 255, 0x68 / 255, 0x8E / 255),
        (0x26 / 255, 0x82 / 255, 0x8E / 255),
        (0x1F / 255, 0x9E / 255, 0x89 / 255),
        (0x35 / 255, 0xB7 / 255, 0x79 / 255),
        (0x6E / 255, 0xCE / 255, 0x58 / 255),
        (0xB5 / 255, 0xDE / 255, 0x2B / 255),
        (0xFD / 255, 0xE7 / 255, 0x25 / 255),
    ],
    "plasma": [
        (0x0D / 255, 0x08 / 255, 0x87 / 255),
        (0x46 / 255, 0x03 / 255, 0x9F / 255),
        (0x56 / 255, 0x01 / 255, 0xA4 / 255),
        (0x6A / 255, 0x00 / 255, 0xA8 / 255),
        (0x8F / 255, 0x0D / 255, 0xA4 / 255),
        (0xB1 / 255, 0x2A / 255, 0x90 / 255),
        (0xCC / 255, 0x47 / 255, 0x78 / 255),
        (0xE1 / 255, 0x64 / 255, 0x62 / 255),
        (0xF2 / 255, 0x84 / 255, 0x4B / 255),
        (0xFC / 255, 0xA6 / 255, 0x36 / 255),
        (0xFC / 255, 0xCE / 255, 0x25 / 255),
    ],
    "greys": [
        (1.0, 1.0, 1.0),
        (0xF0 / 255, 0xF0 / 255, 0xF0 / 255),
        (0xBD / 255, 0xBD / 255, 0xBD / 255),
        (0x63 / 255, 0x63 / 255, 0x63 / 255),
        (0.0, 0.0, 0.0),
    ],
    "gray": [(0.0, 0.0, 0.0), (1.0, 1.0, 1.0)],
    "grey": [(0.0, 0.0, 0.0), (1.0, 1.0, 1.0)],
}

STYLE_SHADING = {
    "default": (0.58, 0.42, 1.0),
    "matte": (0.74, 0.26, 0.7),
    "flat": (1.0, 0.0, 0.0),
    "glossy": (0.42, 0.58, 1.8),
    "sculpted": (0.34, 0.66, 1.4),
    "sketch": (1.0, 0.0, 0.0),
}


@dataclass(frozen=True)
class PreparedMesh:
    hemisphere: str
    vertices: tuple[tuple[float, float, float], ...]
    faces: tuple[tuple[int, int, int], ...]
    labels: tuple[int, ...]
    normals: tuple[tuple[float, float, float], ...]


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _norm(v):
    length = math.sqrt(_dot(v, v))
    if length == 0:
        return (0.0, 0.0, 0.0)
    return (v[0] / length, v[1] / length, v[2] / length)


def _add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def _mul(v, scalar):
    return (v[0] * scalar, v[1] * scalar, v[2] * scalar)


def prepare_mesh(mesh: HemisphereMesh) -> PreparedMesh:
    p = mesh.positions
    vertices = tuple(
        (float(p[i]), float(p[i + 1]), float(p[i + 2]))
        for i in range(0, len(p), 3)
    )
    f = mesh.faces
    faces = tuple(
        (int(f[i]), int(f[i + 1]), int(f[i + 2])) for i in range(0, len(f), 3)
    )
    normals = []
    for ia, ib, ic in faces:
        normals.append(
            _norm(_cross(_sub(vertices[ib], vertices[ia]), _sub(vertices[ic], vertices[ia])))
        )
    return PreparedMesh(
        hemisphere=mesh.hemisphere,
        vertices=vertices,
        faces=faces,
        labels=mesh.labels,
        normals=tuple(normals),
    )


def parse_color(value) -> tuple[float, float, float]:
    if isinstance(value, str):
        key = value.lower()
        if key in NAMED_COLORS:
            return NAMED_COLORS[key]
        if key.startswith("#") and len(key) == 7:
            return tuple(int(key[i : i + 2], 16) / 255.0 for i in (1, 3, 5))
        raise ValueError(f"unsupported colour {value!r}")
    return tuple(float(v) for v in value[:3])


def colormap(name: str, t: float) -> tuple[float, float, float]:
    stops = COLORMAPS.get(name, COLORMAPS["viridis"])
    t = min(1.0, max(0.0, t))
    if len(stops) == 1:
        return stops[0]
    scaled = t * (len(stops) - 1)
    index = min(len(stops) - 2, int(scaled))
    frac = scaled - index
    a, b = stops[index], stops[index + 1]
    return tuple(a[channel] * (1.0 - frac) + b[channel] * frac for channel in range(3))


def resolve_layout(count: int) -> tuple[int, int]:
    if count <= 1:
        return (1, 1)
    if count <= 4:
        return (1, count)
    if count <= 6:
        return (2, 3)
    return (math.ceil(count / 4), 4)


def values_by_region(atlas: CorticalAtlas, data) -> dict[int, float]:
    if isinstance(data, Mapping):
        return {
            region.id: float(data[region.name]) if region.name in data else math.nan
            for region in atlas.regions
        }
    values = list(data)
    return {
        region.id: float(values[index]) if index < len(values) else math.nan
        for index, region in enumerate(atlas.regions)
    }


def blur_values(mesh: PreparedMesh, values: Sequence[float], iterations: int = 4):
    neighbors = [set() for _ in mesh.vertices]
    for ia, ib, ic in mesh.faces:
        neighbors[ia].update((ib, ic))
        neighbors[ib].update((ia, ic))
        neighbors[ic].update((ia, ib))
    current = list(values)
    for _ in range(iterations):
        updated = []
        for index, value in enumerate(current):
            valid = [current[n] for n in neighbors[index] if math.isfinite(current[n])]
            if not math.isfinite(value) or not valid:
                updated.append(value)
            else:
                updated.append((value + sum(valid)) / (len(valid) + 1))
        current = updated
    return current


def vertex_colors(
    atlas: CorticalAtlas,
    mesh: PreparedMesh,
    data_values: dict[int, float] | None,
    *,
    cmap: str,
    vmin: float,
    vmax: float,
    nan_color,
):
    region_colors = {region.id: region.color for region in atlas.regions}
    fallback = parse_color(nan_color)
    colors = []
    if data_values is None:
        for label in mesh.labels:
            colors.append(region_colors.get(label, fallback))
        return colors, None

    values = [data_values.get(label, math.nan) for label in mesh.labels]
    span = vmax - vmin
    for value in values:
        if not math.isfinite(value) or span == 0:
            colors.append(fallback)
        else:
            colors.append(colormap(cmap, (value - vmin) / span))
    return colors, values


def write_png(path: str | Path, width: int, height: int, pixels: bytearray) -> None:
    def chunk(tag: bytes, payload: bytes) -> bytes:
        return (
            struct.pack(">I", len(payload))
            + tag
            + payload
            + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)
        )

    rows = []
    stride = width * 4
    for y in range(height):
        rows.append(b"\x00" + bytes(pixels[y * stride : (y + 1) * stride]))
    payload = b"".join(rows)
    data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk("IHDR".encode(), struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk("IDAT".encode(), zlib.compress(payload, 6))
        + chunk("IEND".encode(), b"")
    )
    Path(path).write_bytes(data)


def _affine_gradient(x0, y0, x1, y1, x2, y2, v0, v1, v2, det):
    return (
        ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / det,
        ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det,
    )


def _set_pixel(pixels: bytearray, width: int, x: int, y: int, rgb, alpha: float = 1.0):
    offset = (y * width + x) * 4
    if alpha >= 1.0:
        pixels[offset] = int(rgb[0])
        pixels[offset + 1] = int(rgb[1])
        pixels[offset + 2] = int(rgb[2])
        pixels[offset + 3] = 255
    else:
        inv = 1.0 - alpha
        pixels[offset] = int(pixels[offset] * inv + rgb[0] * alpha)
        pixels[offset + 1] = int(pixels[offset + 1] * inv + rgb[1] * alpha)
        pixels[offset + 2] = int(pixels[offset + 2] * inv + rgb[2] * alpha)
        pixels[offset + 3] = 255


def _camera_frame(meshes, view_name: str, zoom: float, aspect: float):
    direction, up, _side = VIEW_CONFIGS[view_name]
    zaxis = _norm(direction)
    xaxis = _norm(_cross(up, zaxis))
    yaxis = _cross(zaxis, xaxis)

    mins = [math.inf, math.inf, math.inf]
    maxs = [-math.inf, -math.inf, -math.inf]
    for mesh in meshes:
        for vertex in mesh.vertices:
            for axis in range(3):
                mins[axis] = min(mins[axis], vertex[axis])
                maxs[axis] = max(maxs[axis], vertex[axis])
    center = tuple((mins[i] + maxs[i]) / 2.0 for i in range(3))

    xmin = ymin = math.inf
    xmax = ymax = -math.inf
    for bits in range(8):
        point = tuple(maxs[i] if bits & (1 << i) else mins[i] for i in range(3))
        rel = _sub(point, center)
        x = _dot(rel, xaxis)
        y = _dot(rel, yaxis)
        xmin = min(xmin, x)
        xmax = max(xmax, x)
        ymin = min(ymin, y)
        ymax = max(ymax, y)

    half_w = (xmax - xmin) * 0.52 / zoom
    half_h = (ymax - ymin) * 0.52 / zoom
    if half_w / half_h > aspect:
        half_h = half_w / aspect
    else:
        half_w = half_h * aspect
    return center, xaxis, yaxis, zaxis, half_w, half_h


def _project_vertices(mesh, center, xaxis, yaxis, zaxis, half_w, half_h, left, top, cell_w, cell_h):
    projected = []
    cx = left + cell_w / 2.0
    cy = top + cell_h / 2.0
    for vertex in mesh.vertices:
        rel = _sub(vertex, center)
        x = _dot(rel, xaxis)
        y = _dot(rel, yaxis)
        z = _dot(rel, zaxis)
        projected.append(
            (
                cx + (x / half_w) * (cell_w / 2.0),
                cy - (y / half_h) * (cell_h / 2.0),
                z,
            )
        )
    return projected


def _raster_mesh(
    mesh: PreparedMesh,
    projected,
    colors,
    pixels: bytearray,
    zbuffer,
    width: int,
    height: int,
    xaxis,
    yaxis,
    zaxis,
    style: str,
    clip_left: int,
    clip_top: int,
    clip_right: int,
    clip_bottom: int,
):
    ambient, diffuse, power = STYLE_SHADING.get(style, STYLE_SHADING["default"])
    light_camera = _norm((-0.38, 0.42, 0.82))
    light_world = _norm(
        _add(
            _add(_mul(xaxis, light_camera[0]), _mul(yaxis, light_camera[1])),
            _mul(zaxis, light_camera[2]),
        )
    )

    for face_index, (ia, ib, ic) in enumerate(mesh.faces):
        x0, y0, z0 = projected[ia]
        x1, y1, z1 = projected[ib]
        x2, y2, z2 = projected[ic]
        minx = max(clip_left, int(math.floor(min(x0, x1, x2))))
        maxx = min(clip_right - 1, int(math.ceil(max(x0, x1, x2))))
        miny = max(clip_top, int(math.floor(min(y0, y1, y2))))
        maxy = min(clip_bottom - 1, int(math.ceil(max(y0, y1, y2))))
        if minx > maxx or miny > maxy:
            continue

        det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(det) < 1e-9:
            continue

        normal = mesh.normals[face_index]
        incidence = abs(_dot(normal, light_world))
        facing = abs(_dot(normal, zaxis))
        shade = ambient + diffuse * (incidence**power)
        if style in {"glossy", "sculpted"}:
            shade += 0.16 * (facing**8)
        shade = min(1.25, shade)

        c0 = colors[ia]
        c1 = colors[ib]
        c2 = colors[ic]
        dzdx, dzdy = _affine_gradient(x0, y0, x1, y1, x2, y2, z0, z1, z2, det)
        drdx, drdy = _affine_gradient(x0, y0, x1, y1, x2, y2, c0[0], c1[0], c2[0], det)
        dgdx, dgdy = _affine_gradient(x0, y0, x1, y1, x2, y2, c0[1], c1[1], c2[1], det)
        dbdx, dbdy = _affine_gradient(x0, y0, x1, y1, x2, y2, c0[2], c1[2], c2[2], det)

        a0 = y2 - y1
        b0 = -(x2 - x1)
        k0 = -x1 * a0 - y1 * b0
        a1 = y0 - y2
        b1 = -(x0 - x2)
        k1 = -x2 * a1 - y2 * b1
        a2 = y1 - y0
        b2 = -(x1 - x0)
        k2 = -x0 * a2 - y0 * b2
        orientation = a0 * x0 + b0 * y0 + k0
        positive = orientation >= 0

        for pyi in range(miny, maxy + 1):
            py = pyi + 0.5
            row = pyi * width
            px0 = minx + 0.5
            zbase = z0 + dzdx * (px0 - x0) + dzdy * (py - y0)
            rbase = c0[0] + drdx * (px0 - x0) + drdy * (py - y0)
            gbase = c0[1] + dgdx * (px0 - x0) + dgdy * (py - y0)
            bbase = c0[2] + dbdx * (px0 - x0) + dbdy * (py - y0)
            for pxi in range(minx, maxx + 1):
                px = pxi + 0.5
                w0 = a0 * px + b0 * py + k0
                w1 = a1 * px + b1 * py + k1
                w2 = a2 * px + b2 * py + k2
                inside = (w0 >= 0 and w1 >= 0 and w2 >= 0) if positive else (w0 <= 0 and w1 <= 0 and w2 <= 0)
                if inside:
                    z = zbase
                    index = row + pxi
                    if z > zbuffer[index]:
                        zbuffer[index] = z
                        r = min(255.0, max(0.0, rbase * 255.0 * shade))
                        g = min(255.0, max(0.0, gbase * 255.0 * shade))
                        b = min(255.0, max(0.0, bbase * 255.0 * shade))
                        _set_pixel(pixels, width, pxi, pyi, (r, g, b))
                zbase += dzdx
                rbase += drdx
                gbase += dgdx
                bbase += dbdx


def _normalize_contours(contours, atlas):
    if not contours:
        return []
    if contours is True:
        return [(None, (0.0, 0.0, 0.0), 1.4)]
    groups = []
    for key, style in contours.items():
        if key == "*":
            selected = None
        else:
            selected = {region.id for region in atlas.regions if region.name == key}
            if not selected:
                continue
        groups.append((selected, parse_color(style.get("color", "black")), float(style.get("line_width", 1.0))))
    return groups


def _draw_line(pixels, zbuffer, width, height, p0, p1, color, thickness, clip):
    left, top, right, bottom = clip
    dx = p1[0] - p0[0]
    dy = p1[1] - p0[1]
    steps = max(1, int(math.ceil(max(abs(dx), abs(dy)) * 1.5)))
    radius = max(0, int(round(thickness / 2.0)))
    rgb = tuple(channel * 255.0 for channel in color)
    for step in range(steps + 1):
        t = step / steps
        x = p0[0] + dx * t
        y = p0[1] + dy * t
        z = p0[2] + (p1[2] - p0[2]) * t + 0.12
        xi = int(round(x))
        yi = int(round(y))
        for oy in range(-radius, radius + 1):
            for ox in range(-radius, radius + 1):
                xx = xi + ox
                yy = yi + oy
                if xx < left or xx >= right or yy < top or yy >= bottom or xx < 0 or yy < 0 or xx >= width or yy >= height:
                    continue
                index = yy * width + xx
                if z >= zbuffer[index] - 0.03:
                    _set_pixel(pixels, width, xx, yy, rgb, 0.92)


def _draw_contours(mesh, projected, groups, pixels, zbuffer, width, height, clip):
    if not groups:
        return
    edges = set()
    for ia, ib, ic in mesh.faces:
        for a, b in ((ia, ib), (ib, ic), (ic, ia)):
            if mesh.labels[a] == mesh.labels[b]:
                continue
            edges.add((a, b) if a < b else (b, a))
    for selected, color, line_width in groups:
        for a, b in edges:
            if selected is not None and mesh.labels[a] not in selected and mesh.labels[b] not in selected:
                continue
            _draw_line(
                pixels,
                zbuffer,
                width,
                height,
                projected[a],
                projected[b],
                color,
                line_width,
                clip,
            )


def _draw_stipple(projected, pixels, zbuffer, width, height, clip, view_index):
    left, top, right, bottom = clip
    for index, (x, y, z) in enumerate(projected):
        marker = ((index * 73856093) ^ (view_index * 19349663)) & 1023
        if marker >= 48:
            continue
        xi = int(round(x))
        yi = int(round(y))
        if xi < left or xi >= right or yi < top or yi >= bottom:
            continue
        pixel_index = yi * width + xi
        if z + 0.1 >= zbuffer[pixel_index]:
            _set_pixel(pixels, width, xi, yi, (20.0, 20.0, 20.0), 0.28)


def render_plot(
    atlas: CorticalAtlas,
    meshes: Mapping[str, PreparedMesh],
    output: str | Path,
    *,
    data=None,
    views=("left_lateral", "superior", "right_lateral", "posterior"),
    cmap="viridis",
    vminmax=None,
    nan_color=(0.82, 0.82, 0.82),
    style="default",
    zoom=0.9,
    blur: int = 0,
    contours=None,
    cell_width: int = CELL_W,
    cell_height: int = CELL_H,
):
    for view in views:
        if view not in VIEW_CONFIGS:
            raise ValueError(f"unknown view {view!r}")

    data_values = values_by_region(atlas, data) if data is not None else None
    if data_values is not None:
        finite = [value for value in data_values.values() if math.isfinite(value)]
        default_min = min(finite) if finite else 0.0
        default_max = max(finite) if finite else 1.0
        vmin = default_min if vminmax is None or vminmax[0] is None else float(vminmax[0])
        vmax = default_max if vminmax is None or vminmax[1] is None else float(vminmax[1])
    else:
        vmin = 0.0
        vmax = 1.0

    color_sets = {}
    value_sets = {}
    for key, mesh in meshes.items():
        colors, values = vertex_colors(
            atlas,
            mesh,
            data_values,
            cmap=cmap,
            vmin=vmin,
            vmax=vmax,
            nan_color=nan_color,
        )
        if values is not None and blur:
            values = blur_values(mesh, values, blur)
            span = vmax - vmin
            fallback = parse_color(nan_color)
            colors = [
                fallback
                if not math.isfinite(value) or span == 0
                else colormap(cmap, min(1.0, max(0.0, (value - vmin) / span)))
                for value in values
            ]
        color_sets[key] = colors
        value_sets[key] = values

    rows, cols = resolve_layout(len(views))
    width = cols * cell_width
    height = rows * cell_height
    pixels = bytearray(b"\xff" * (width * height * 4))
    zbuffer = [-1e30] * (width * height)
    contour_groups = _normalize_contours(contours, atlas)

    for view_index, view in enumerate(views):
        row = view_index // cols
        col = view_index % cols
        left = col * cell_width
        top = row * cell_height
        right = left + cell_width
        bottom = top + cell_height
        side = VIEW_CONFIGS[view][2]
        visible = [meshes[key] for key in ("L", "R") if side == "both" or key == side]
        center, xaxis, yaxis, zaxis, half_w, half_h = _camera_frame(
            visible, view, zoom, cell_width / cell_height
        )
        projections = {}
        for mesh in visible:
            projected = _project_vertices(
                mesh,
                center,
                xaxis,
                yaxis,
                zaxis,
                half_w,
                half_h,
                left,
                top,
                cell_width,
                cell_height,
            )
            projections[mesh.hemisphere] = projected
            _raster_mesh(
                mesh,
                projected,
                color_sets[mesh.hemisphere],
                pixels,
                zbuffer,
                width,
                height,
                xaxis,
                yaxis,
                zaxis,
                style,
                left,
                top,
                right,
                bottom,
            )
        clip = (left, top, right, bottom)
        for mesh in visible:
            _draw_contours(
                mesh,
                projections[mesh.hemisphere],
                contour_groups,
                pixels,
                zbuffer,
                width,
                height,
                clip,
            )
            if style == "sketch":
                _draw_stipple(
                    projections[mesh.hemisphere],
                    pixels,
                    zbuffer,
                    width,
                    height,
                    clip,
                    view_index,
                )

    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    write_png(output, width, height, pixels)
    return output
