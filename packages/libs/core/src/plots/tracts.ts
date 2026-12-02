import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { loadTractAtlas, type TractData } from '../data/meshes';
import { loadBmeshSurfaces } from '../vol/project';
import { loadColormap, sampleColormap } from '../color/colormaps';
import { generateDistinctColors } from '../color/distinct';
import { parseColor, valuesToColors } from '../color/mapToColors';
import { prepData, type RegionData } from '../geometry/mapValues';
import { BrainScene } from '../render/scene';
import { SketchDotsMaterial } from '../render/dots';
import {
  makeColorbarStrip,
  svgToDataURLImage,
  type ColorbarStrip,
} from '../render/colorbar';
import { defaultSize, resolveLayout, resolveViews } from '../render/camera';
import {
  addContextBrain,
  addDotsForSurface,
  dotScaleFor,
  sideForName,
  type HemisphereSurface,
} from './shared';
import type { AssetSource } from '../data/manifest';
import type { PlotHandle, Size, StyleName, ViewsOption } from '../render/types';

export interface TractOptions {
  /** dict keyed by tract name, scalar or per-point array; array in atlas order; null = categorical */
  data?: RegionData | Record<string, number | number[]> | null;
  /** tract atlas name (default 'xtract_tiny') */
  atlas?: string;
  views?: ViewsOption;
  layout?: [number, number];
  size?: Size;
  cmap?: string;
  /** tract opacity 0..1 (default 1.0) */
  alpha?: number;
  vminmax?: [number | null, number | null];
  nanColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  /** opacity of tracts with no data (0 hides them) */
  nanAlpha?: number;
  style?: StyleName;
  /** context brain: bmesh name or null to disable */
  bmesh?: string | null;
  bmeshAlpha?: number;
  bmeshColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  bmeshStyle?: 'default' | 'glass';
  zoom?: number;
  /** color streamlines by |tangent| orientation (RGB) instead of data */
  orientationColoring?: boolean;
  /** extra line options; only lineWidth (px) is honoured (default 1.2) */
  tractKwargs?: { lineWidth?: number; renderLinesAsTubes?: boolean } & Record<
    string,
    unknown
  >;
  outline?: boolean | Record<string, unknown> | null;
  assets?: AssetSource;
}

/** One streamline -> segment endpoint pairs for LineSegmentsGeometry. */
function buildTractSegments(tract: TractData): {
  positions: Float32Array;
  /** per-point index map: segment endpoint -> streamline point index */
  pointIndex: Uint32Array;
  nSegments: number;
} {
  const { points, offsets, nStreamlines } = tract;
  // count segments
  let nSeg = 0;
  for (let s = 0; s < nStreamlines; s++) {
    nSeg += offsets[s + 1]! - offsets[s]! - 1;
  }
  const pos = new Float32Array(nSeg * 6);
  const pidx = new Uint32Array(nSeg * 2);
  let o = 0;
  let si = 0;
  for (let s = 0; s < nStreamlines; s++) {
    const start = offsets[s]!;
    const end = offsets[s + 1]!;
    for (let k = start; k < end - 1; k++) {
      const a = k * 3;
      const b = (k + 1) * 3;
      pos[o] = points[a]!;
      pos[o + 1] = points[a + 1]!;
      pos[o + 2] = points[a + 2]!;
      pos[o + 3] = points[b]!;
      pos[o + 4] = points[b + 1]!;
      pos[o + 5] = points[b + 2]!;
      pidx[si * 2] = k;
      pidx[si * 2 + 1] = k + 1;
      si++;
      o += 6;
    }
  }
  return { positions: pos, pointIndex: pidx, nSegments: nSeg };
}

/**
 * plot_tracts — streamline atlas rendered as wide GPU lines inside a
 * translucent context brain. See AUDIT.md for the option mapping.
 *
 * Difference from Python: streamlines are rendered as camera-facing
 * wide lines (LineSegments2) rather than 3D tubes — same look at
 * typical zoom, far cheaper. `tract_kwargs.line_width` maps to pixel
 * linewidth.
 */
export async function plotTracts(
  container: HTMLElement,
  options: TractOptions = {}
): Promise<PlotHandle> {
  const atlasName = options.atlas ?? 'xtract_tiny';
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const alpha = options.alpha ?? 1.0;
  const nanAlpha = options.nanAlpha ?? 1.0;
  const orientation = options.orientationColoring ?? false;
  const lineWidth = numOr(options.tractKwargs?.lineWidth, 1.2);
  const nanColor = parseColor(options.nanColor ?? '#BDBDBD');
  const bmeshAlpha = options.bmeshAlpha ?? 0.15;
  const bmeshColor = parseColor(options.bmeshColor ?? 'lightgray');
  const bmeshStyle = options.bmeshStyle ?? 'default';

  const source = options.assets ?? {};
  const atlas = await loadTractAtlas(atlasName, source);
  const tractNames = atlas.regions;

  // ---- data prep -------------------------------------------------------
  const isCat = options.data == null || orientation;
  const rawData = isCat
    ? null
    : (prepData(options.data as RegionData, tractNames) as Record<
        string,
        number | number[] | null
      >);

  // per-tract resolved values: scalar | array | null(nan)
  type TractVal =
    | { kind: 'scalar'; v: number }
    | { kind: 'array'; v: Float64Array }
    | { kind: 'nan' };
  const vals = new Map<string, TractVal>();
  let vmin = 0;
  let vmax = 1;
  if (rawData) {
    const all: number[] = [];
    for (const name of tractNames) {
      const v = rawData[name];
      if (v === undefined || v === null) {
        vals.set(name, { kind: 'nan' });
        continue;
      }
      if (typeof v === 'string') {
        throw new Error(
          `brain.three.js: .tsf tractometry files are not supported in the ` +
            `browser; pass numeric data for tract "${name}".`
        );
      }
      if (Array.isArray(v) || ArrayBuffer.isView(v)) {
        const arr = Float64Array.from(v as ArrayLike<number>);
        const tv: TractVal = { kind: 'array', v: arr };
        vals.set(name, tv);
        for (const x of arr) if (!Number.isNaN(x)) all.push(x);
      } else {
        const tv: TractVal = Number.isNaN(v as number)
          ? { kind: 'nan' }
          : { kind: 'scalar', v: v as number };
        vals.set(name, tv);
        if (tv.kind === 'scalar') all.push(tv.v);
      }
    }
    const vv = options.vminmax ?? [null, null];
    vmin = vv[0] ?? (all.length ? Math.min(...all) : 0);
    vmax = vv[1] ?? (all.length ? Math.max(...all) : 1);
  }

  // categorical colors
  const catColors = isCat
    ? generateDistinctColors(tractNames.length, 42)
    : null;

  // ---- colormap ---------------------------------------------------------
  const cmap =
    rawData && !orientation
      ? await loadColormap(options.cmap ?? 'coolwarm', source)
      : null;

  // ---- build per-tract line objects ------------------------------------
  const views = resolveViews(options.views);
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  const bmesh =
    options.bmesh === null
      ? null
      : await loadBmeshSurfaces(options.bmesh ?? 'midthickness', source);
  if (bmesh) {
    addContextBrain(scene, bmesh, bmeshAlpha, bmeshColor, bmeshStyle, style);
  }

  // shared bounding box of all tract points for camera framing
  const allBounds = new THREE.Box3();
  {
    const tmp = new THREE.Vector3();
    for (const name of tractNames) {
      const t = atlas.tracts[name];
      if (!t) continue;
      for (let i = 0; i < t.nPoints; i++) {
        tmp.set(t.points[i * 3]!, t.points[i * 3 + 1]!, t.points[i * 3 + 2]!);
        allBounds.expandByPoint(tmp);
      }
    }
  }

  const dpr = scene.renderer.getPixelRatio();
  const materials: LineMaterial[] = [];

  tractNames.forEach((name, ti) => {
    const tract = atlas.tracts[name];
    if (!tract || tract.nPoints < 2) return;

    // side filter happens per-view in the scene; data checks first
    const val = vals.get(name);
    const hasValue =
      rawData == null || orientation
        ? true
        : val !== undefined &&
          val.kind !== 'nan' &&
          (val.kind === 'scalar' || val.v.some((x) => !Number.isNaN(x)));
    if (rawData && !orientation && !hasValue && nanAlpha === 0) return;

    const side = sideForName(name);

    const { positions, pointIndex, nSegments } = buildTractSegments(tract);
    if (nSegments === 0) return;

    const geo = new LineSegmentsGeometry();
    geo.setPositions(positions);

    // per-endpoint colors
    const colors = new Float32Array(nSegments * 6);
    const tmp = new Float32Array(4);
    const range = vmax - vmin;

    const fillUniform = (c: [number, number, number, number]) => {
      for (let sgm = 0; sgm < nSegments; sgm++) {
        for (let e = 0; e < 2; e++) {
          const o = (sgm * 2 + e) * 3;
          colors[o] = c[0];
          colors[o + 1] = c[1];
          colors[o + 2] = c[2];
        }
      }
    };

    if (orientation) {
      // |tangent| -> RGB per point, endpoints share the point's color
      for (let sgm = 0; sgm < nSegments; sgm++) {
        for (let e = 0; e < 2; e++) {
          const pi = pointIndex[sgm * 2 + e]!;
          const o = (sgm * 2 + e) * 3;
          colors[o] = Math.min(Math.abs(tract.tangents[pi * 3]!), 1);
          colors[o + 1] = Math.min(Math.abs(tract.tangents[pi * 3 + 1]!), 1);
          colors[o + 2] = Math.min(Math.abs(tract.tangents[pi * 3 + 2]!), 1);
        }
      }
    } else if (rawData && cmap) {
      if (val && val.kind === 'scalar') {
        const t = range === 0 ? 0 : (val.v - vmin) / range;
        sampleColormap(cmap, t, tmp, 0);
        fillUniform([tmp[0]!, tmp[1]!, tmp[2]!, 1]);
      } else if (val && val.kind === 'array') {
        for (let sgm = 0; sgm < nSegments; sgm++) {
          for (let e = 0; e < 2; e++) {
            const pi = pointIndex[sgm * 2 + e]!;
            const x = val.v[pi]!;
            const o = (sgm * 2 + e) * 3;
            if (Number.isNaN(x)) {
              colors[o] = nanColor[0];
              colors[o + 1] = nanColor[1];
              colors[o + 2] = nanColor[2];
            } else {
              const t = range === 0 ? 0 : (x - vmin) / range;
              sampleColormap(cmap, t, tmp, 0);
              colors[o] = tmp[0]!;
              colors[o + 1] = tmp[1]!;
              colors[o + 2] = tmp[2]!;
            }
          }
        }
      } else {
        fillUniform([nanColor[0], nanColor[1], nanColor[2], 1]);
      }
    } else {
      const c = catColors![ti]!;
      fillUniform([c[0], c[1], c[2], 1]);
    }
    geo.setColors(colors);

    const opacity =
      rawData && !orientation ? (hasValue ? alpha : nanAlpha) : alpha;
    const mat = new LineMaterial({
      color: 0xffffff,
      vertexColors: true,
      linewidth: lineWidth,
      resolution: new THREE.Vector2(size.width * dpr, size.height * dpr),
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    materials.push(mat);
    const lineObj = new LineSegments2(geo, mat);
    lineObj.computeLineDistances?.();
    // world-space bounding box for camera framing (LineSegmentsGeometry
    // has no 'position' attribute for computeBoundingBox)
    const box = allBounds.clone();
    scene.addMesh(lineObj, side, undefined, false, box);
  });

  // 'sketch' context dots (tracts are lines; Python adds no tract dots)
  let ctxDotMat: SketchDotsMaterial | null = null;
  if (style === 'sketch' && bmesh) {
    ctxDotMat = new SketchDotsMaterial([0.33, 0.33, 0.33], 0.5);
    for (const hemi of ['L', 'R'] as const) {
      addDotsForSurface(
        scene,
        views,
        bmesh[hemi] as HemisphereSurface,
        hemi,
        ctxDotMat,
        9000 + (hemi === 'L' ? 0 : 1)
      );
    }
  }

  // colorbar
  let strip: ColorbarStrip | null = null;
  if (rawData && !orientation && cmap) {
    strip = makeColorbarStrip([{ table: cmap, vmin, vmax }], size.width);
    container.appendChild(strip.element);
  }

  const cellH = size.height / layout[0];
  const scaleDots = (fr: { halfHeight: number }) => {
    ctxDotMat?.setPointScale(dotScaleFor(fr.halfHeight, cellH, dpr));
  };
  scene.renderViews(views, layout, zoom, ctxDotMat ? scaleDots : undefined);

  const handle: PlotHandle = {
    element: container,
    update(opts) {
      handle.dispose();
      return plotTracts(container, { ...options, ...opts } as TractOptions);
    },
    async toPNG() {
      const gl = scene.canvas;
      const stripH = strip
        ? Math.round(strip.height * scene.renderer.getPixelRatio())
        : 0;
      const out = document.createElement('canvas');
      out.width = gl.width;
      out.height = gl.height + stripH;
      const ctx = out.getContext('2d')!;
      ctx.drawImage(gl, 0, 0);
      if (strip) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, gl.height, out.width, stripH);
        let y = gl.height;
        for (const item of strip.items) {
          const img = await svgToDataURLImage(item.svg);
          const w = item.width * scene.renderer.getPixelRatio();
          const h = item.height * scene.renderer.getPixelRatio();
          ctx.drawImage(img, (out.width - w) / 2, y, w, h);
          y += h;
        }
      }
      return out.toDataURL('image/png');
    },
    dispose() {
      scene.dispose();
      for (const m of materials) m.dispose();
      strip?.element.remove();
    },
  };
  return handle;
}

function numOr(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
