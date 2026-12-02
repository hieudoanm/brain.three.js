import * as THREE from 'three';
import {
  assetBase,
  fetchAsset,
  fetchJson,
  fetchManifest,
  f32View,
  i32View,
  u32View,
  type AssetSource,
  type LutTable,
  type Manifest,
} from '../data/manifest';
import { getAtlasRegions } from '../data/resources';
import {
  mapValuesToSurface,
  prepData,
  type RegionData,
} from '../geometry/mapValues';
import { getRegionBoundaries } from '../geometry/boundaries';
import { tubeFromSegments } from '../geometry/tubes';
import { loadColormap, type ColormapTable } from '../color/colormaps';
import {
  labelsToColors,
  parseColor,
  valuesToColors,
} from '../color/mapToColors';
import { BrainScene } from '../render/scene';
import { makeSurfaceMaterial } from '../render/materials';
import {
  addHemispherePieces,
  addOutlineMeshes,
  addSketchDots,
  dotScaleFor,
  isPlainDict,
  numOr,
  resolveOutlineKw,
  type HemisphereSurface,
} from './shared';
import { makeColorbarStrip, type ColorbarStrip } from '../render/colorbar';
import { defaultSize, resolveLayout, resolveViews } from '../render/camera';
import {
  type PlotHandle,
  type Size,
  type StyleName,
  type ViewsOption,
} from '../render/types';

export type { ProcVertices } from './shared';
import type { ProcVertices } from './shared';

export interface CorticalOptions {
  /** dict keyed by region name, or array in atlas order; null/undefined = categorical atlas view */
  data?: RegionData | null;
  /** cortical atlas name (default 'aparc') */
  atlas?: string;
  /** bmesh surface to paint on (default 'midthickness') */
  bmesh?: string | null;
  views?: ViewsOption;
  layout?: [number, number];
  /** pixel size of the plot area (replaces figsize) */
  size?: Size;
  cmap?: string;
  vminmax?: [number | null, number | null];
  nanColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  style?: StyleName;
  zoom?: number;
  procVertices?: ProcVertices;
  /**
   * Region boundary contours, mirroring plot_cortical's `contours`:
   * true = all regions; a style dict applies to all regions; a list of
   * region names or a boolean mask selects regions; a dict of
   * {regionName: styleDict} styles regions individually.
   * Style keys: color, line_width (mm diameter), opacity, include_nan,
   * lighting.
   */
  contours?:
    boolean | string | Array<string | boolean> | Record<string, unknown> | null;
  /**
   * Silhouette outline around the closed brain meshes. true/dict enables
   * (dict merges over {color:'black', line_width:0.6, lighting:false});
   * false disables; undefined/null = on for flat/toon/sketch styles.
   */
  outline?: boolean | Record<string, unknown> | null;
  assets?: AssetSource;
}

interface LoadedAtlas {
  manifest: Manifest;
  base: string;
  regions: string[];
  labels: Int32Array; // concatenated L then R
  lut: LutTable;
  surfaces: { L: HemisphereSurface; R: HemisphereSurface };
}

async function loadCorticalInputs(opts: CorticalOptions): Promise<LoadedAtlas> {
  const source = opts.assets ?? {};
  const manifest = await fetchManifest(source);
  const base = assetBase(source);

  const bmeshName = opts.bmesh ?? 'midthickness';
  const bmeshEntry = manifest.bmeshes[bmeshName];
  if (!bmeshName)
    throw new Error('brain.three.js: bmesh is required for plotCortical');
  if (!bmeshEntry) {
    throw new Error(
      `brain.three.js: unknown bmesh "${bmeshName}". Available: ${Object.keys(manifest.bmeshes).join(', ')}`
    );
  }

  const atlasName = opts.atlas ?? 'aparc';
  const atlas = manifest.cortical[atlasName];
  if (!atlas) {
    throw new Error(
      `brain.three.js: unknown cortical atlas "${atlasName}". Available: ${Object.keys(manifest.cortical).join(', ')}`
    );
  }

  const [posL, faceL, posR, faceR, labBuf, lut] = await Promise.all([
    fetchAsset(base, bmeshEntry.L.positions),
    fetchAsset(base, bmeshEntry.L.faces),
    fetchAsset(base, bmeshEntry.R.positions),
    fetchAsset(base, bmeshEntry.R.faces),
    fetchAsset(base, atlas.vertexMap),
    fetchJson<LutTable>(base, atlas.lut),
  ]);

  const surfaces = {
    L: {
      positions: f32View(posL),
      faces: u32View(faceL),
      nVertices: bmeshEntry.L.nVertices,
    },
    R: {
      positions: f32View(posR),
      faces: u32View(faceR),
      nVertices: bmeshEntry.R.nVertices,
    },
  };

  const labels = i32View(labBuf);
  const regions = await getAtlasRegions(atlasName, 'cortical', source);

  return { manifest, base, regions, labels, lut, surfaces };
}

interface ContourGroup {
  regionIds: Set<number> | null;
  includeNan: boolean;
  color: [number, number, number, number];
  lineWidth: number;
  opacity: number;
  lighting: boolean;
}

/** Port of _build_contour_layers' option parsing (geometry built later). */
function parseContoursOption(
  contours: CorticalOptions['contours'],
  lut: LutTable
): ContourGroup[] {
  if (contours === false || contours === null || contours === undefined) {
    return [];
  }
  const BASE = {
    color: 'black',
    line_width: 1.0,
    opacity: 1.0,
    include_nan: true,
    lighting: false,
  };
  const nameSet = new Set(lut.names);

  const toGroup = (
    regionIds: Set<number> | null,
    includeNan: boolean,
    kw: Record<string, unknown>
  ): ContourGroup => ({
    regionIds,
    includeNan,
    color: parseColor(
      (kw.color ?? 'black') as Parameters<typeof parseColor>[0]
    ),
    lineWidth: numOr(kw.line_width, 1.0),
    opacity: numOr(kw.opacity, 1.0),
    lighting: Boolean(kw.lighting),
  });

  let spec: unknown = contours === true ? true : contours;
  if (typeof spec === 'string') spec = [spec];

  const isRegionDict =
    isPlainDict(spec) &&
    Object.keys(spec).length > 0 &&
    Object.values(spec).every(isPlainDict);

  if (
    isPlainDict(spec) &&
    !isRegionDict &&
    Object.values(spec).some(isPlainDict)
  ) {
    throw new Error(
      'brain.three.js: contours dict must be either a style dict ' +
        "(e.g. {'color': 'white'}) or a dict of region names mapped to " +
        'style dicts, not a mix of both.'
    );
  }

  if (spec === true) {
    return [toGroup(null, BASE.include_nan, { ...BASE })];
  }

  if (isPlainDict(spec) && !isRegionDict) {
    const merged: Record<string, unknown> = { ...BASE, ...spec };
    const includeNan = Boolean(merged.include_nan);
    delete merged.include_nan;
    return [toGroup(null, includeNan, merged)];
  }

  if (isRegionDict) {
    // group regions that share identical style kwargs
    const buckets = new Map<
      string,
      { kw: Record<string, unknown>; incNan: boolean; ids: number[] }
    >();
    const unknown: string[] = [];
    for (const [rname, rkw] of Object.entries(
      spec as Record<string, unknown>
    )) {
      if (!nameSet.has(rname)) unknown.push(rname);
      const merged: Record<string, unknown> = {
        ...BASE,
        ...(rkw as Record<string, unknown>),
      };
      const incNan = Boolean(merged.include_nan);
      delete merged.include_nan;
      const key = JSON.stringify(
        Object.keys(merged)
          .sort()
          .map((k) => [k, merged[k]])
      );
      let b = buckets.get(key);
      if (!b) {
        b = { kw: merged, incNan, ids: [] };
        buckets.set(key, b);
      }
      // lut.names is dense, indexed by label id
      const rid = lut.names.indexOf(rname);
      if (rid > 0 && lut.names[rid] !== 'Unknown') b.ids.push(rid);
    }
    if (unknown.length) {
      console.warn(
        `brain.three.js: contours ignoring region names not in the atlas: ${unknown.join(', ')}`
      );
    }
    return [...buckets.values()].map((b) =>
      toGroup(new Set(b.ids), b.incNan, b.kw)
    );
  }

  // list of region names or boolean mask
  const arr = Array.isArray(spec) ? spec : [spec];
  const regionIds = new Set<number>();
  if (arr.every((x) => typeof x === 'boolean')) {
    if (arr.length !== lut.ids.length) {
      throw new Error(
        `brain.three.js: contours mask length mismatch! The atlas LUT defines ` +
          `${lut.ids.length} regions, but the mask has ${arr.length}.`
      );
    }
    arr.forEach((flag, i) => {
      if (flag) regionIds.add(lut.ids[i]!);
    });
  } else {
    const unknown: string[] = [];
    for (const name of arr) {
      const rid = lut.names.indexOf(String(name));
      if (rid <= 0 || lut.names[rid] === 'Unknown') {
        unknown.push(String(name));
      } else {
        regionIds.add(rid);
      }
    }
    if (unknown.length) {
      console.warn(
        `brain.three.js: contours ignoring region names not in the atlas: ${unknown.join(', ')}`
      );
    }
  }
  return [toGroup(regionIds, BASE.include_nan, { ...BASE })];
}

/** Fill an aColor attribute with a single RGBA colour. */
function paintSolid(geo: THREE.BufferGeometry, color: number[]): void {
  const n = geo.getAttribute('position')!.count;
  const cols = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    cols[i * 4] = color[0]!;
    cols[i * 4 + 1] = color[1]!;
    cols[i * 4 + 2] = color[2]!;
    cols[i * 4 + 3] = color[3] ?? 1;
  }
  geo.setAttribute('aColor', new THREE.BufferAttribute(cols, 4));
}

function svgToDataURL(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('brain.three.js: failed to rasterize colorbar SVG'));
    };
    img.src = url;
  });
}

/**
 * plot_cortical — atlas-driven cortical surface plot.
 * See AUDIT.md for the full option mapping.
 */
export async function plotCortical(
  container: HTMLElement,
  options: CorticalOptions = {}
): Promise<PlotHandle> {
  const views = resolveViews(options.views);
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const proc =
    options.procVertices === undefined ? 'sharp' : options.procVertices;
  const nanColor = parseColor(options.nanColor ?? [1, 1, 1]);

  const inputs = await loadCorticalInputs(options);
  const { lut, surfaces, labels, regions } = inputs;

  const isCat = options.data == null;
  const dataDict = isCat ? null : prepData(options.data, regions);

  // map region data -> per-vertex values over concatenated L+R labels
  const lutIds = Int32Array.from(lut.ids);
  const allVals = mapValuesToSurface(dataDict, labels, lutIds, lut.names);
  const nL = surfaces.L.nVertices;
  const lhVals = allVals.subarray(0, nL);
  const rhVals = allVals.subarray(nL);

  // colormap / value range
  let cmap: ColormapTable | null = null;
  let vmin = 0;
  let vmax = lut.maxId;
  if (!isCat) {
    cmap = await loadColormap(options.cmap ?? 'coolwarm', options.assets ?? {});
    const vv = options.vminmax ?? [null, null];
    let lo = vv[0];
    let hi = vv[1];
    if (lo == null || hi == null) {
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = 0; i < allVals.length; i++) {
        const v = allVals[i]!;
        if (!Number.isNaN(v)) {
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      if (lo == null) lo = mn === Infinity ? 0 : mn;
      if (hi == null) hi = mx === -Infinity ? 1 : mx;
    }
    vmin = lo;
    vmax = hi;
  }

  // categorical LUT colours; index 0 renders as nan_color (Python:
  // `_lut_colors[0] = to_rgba(nan_color)`)
  const colorFn = isCat
    ? (vals: Float64Array) => labelsToColors(vals, lut.colors, nanColor)
    : (vals: Float64Array) => valuesToColors(vals, vmin, vmax, cmap!, nanColor);

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  addHemispherePieces(
    scene,
    'L',
    surfaces.L,
    lhVals,
    proc,
    nanColor,
    colorFn,
    style
  );
  addHemispherePieces(
    scene,
    'R',
    surfaces.R,
    rhVals,
    proc,
    nanColor,
    colorFn,
    style
  );

  const lhLabels = labels.subarray(0, nL);
  const rhLabels = labels.subarray(nL);

  // region boundary contours (thin tubes, like Python's strip().tube())
  for (const group of parseContoursOption(options.contours, lut)) {
    for (const hemi of ['L', 'R'] as const) {
      const surf = surfaces[hemi];
      const res = getRegionBoundaries(
        Float64Array.from(surf.positions),
        surf.faces,
        hemi === 'L' ? lhLabels : rhLabels,
        hemi === 'L' ? lhVals : rhVals,
        group.includeNan,
        group.regionIds
      );
      if (!res || res.segments.length === 0) continue;
      const geo = tubeFromSegments(
        res.points,
        res.segments,
        group.lineWidth / 2,
        8
      );
      paintSolid(geo, group.color);
      const cmat = makeSurfaceMaterial({
        style: group.lighting ? 'default' : 'flat',
        opacity: group.opacity,
        side: THREE.DoubleSide,
      });
      cmat.polygonOffset = true;
      cmat.polygonOffsetFactor = -2;
      cmat.polygonOffsetUnits = -2;
      const mesh = new THREE.Mesh(geo, cmat);
      scene.addMesh(mesh, hemi);
    }
  }

  // silhouette outline (inflated back-face shell)
  const outlineKw = resolveOutlineKw(options.outline, style);
  if (outlineKw) {
    addOutlineMeshes(scene, surfaces, outlineKw);
  }

  // 'sketch' stipple dots — view-dependent, one Points per view/hemisphere
  const dotMat = addSketchDots(scene, views, surfaces, style);

  // colorbar for continuous data (Python adds one scalar bar)
  let strip: ColorbarStrip | null = null;
  if (!isCat && cmap) {
    strip = makeColorbarStrip([{ table: cmap, vmin, vmax }], size.width);
    container.appendChild(strip.element);
  }

  const cellH = size.height / layout[0];
  const dpr = scene.renderer.getPixelRatio();
  scene.renderViews(
    views,
    layout,
    zoom,
    dotMat
      ? (frustum) => {
          dotMat.setPointScale(dotScaleFor(frustum.halfHeight, cellH, dpr));
        }
      : undefined
  );

  const handle: PlotHandle = {
    element: container,
    update(opts) {
      handle.dispose();
      return plotCortical(container, {
        ...options,
        ...opts,
      } as CorticalOptions);
    },
    async toPNG() {
      const gl = scene.canvas;
      const dpr = scene.renderer.getPixelRatio();
      const stripH = strip ? Math.round(strip.height * dpr) : 0;
      const out = document.createElement('canvas');
      out.width = gl.width;
      out.height = gl.height + stripH;
      const ctx = out.getContext('2d')!;
      ctx.drawImage(gl, 0, 0);
      if (strip) {
        // white background behind the strip for readability
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, gl.height, out.width, stripH);
        let y = gl.height;
        for (const item of strip.items) {
          const img = await svgToDataURL(item.svg);
          const w = item.width * dpr;
          const h = item.height * dpr;
          const x = (out.width - w) / 2;
          ctx.drawImage(img, x, y, w, h);
          y += h;
        }
      }
      return out.toDataURL('image/png');
    },
    dispose() {
      scene.dispose();
      strip?.element.remove();
    },
  };
  return handle;
}
