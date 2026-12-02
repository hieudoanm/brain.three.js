import type { AssetSource } from '../data/manifest';
import { loadColormap, type ColormapTable } from '../color/colormaps';
import {
  labelsToColors,
  parseColor,
  valuesToColors,
  type Rgba,
} from '../color/mapToColors';
import { generateDistinctColors } from '../color/distinct';
import { BrainScene } from '../render/scene';
import {
  makeColorbarStrip,
  svgToDataURLImage,
  type ColorbarStrip,
} from '../render/colorbar';
import { defaultSize, resolveLayout, resolveViews } from '../render/camera';
import {
  type PlotHandle,
  type Size,
  type StyleName,
  type ViewsOption,
} from '../render/types';
import {
  addHemispherePieces,
  addOutlineMeshes,
  addSketchDots,
  dotScaleFor,
  resolveOutlineKw,
  type HemisphereSurface,
  type ProcVertices,
} from './shared';

/** Per-vertex scalar mesh: positions + faces + named scalar arrays. */
export interface VertexMesh {
  positions: ArrayLike<number>;
  faces: ArrayLike<number>;
  /** either {name: values} or a single array (treated as 'Data') */
  scalars?: Record<string, ArrayLike<number>> | ArrayLike<number>;
}

export type LutSpec = 'auto' | ReadonlyArray<string | number[] | Rgba>;

export interface VertexwiseOptions {
  lh: VertexMesh;
  rh: VertexMesh;
  /** which scalar array to plot (default 'Data') */
  scalars?: string;
  /** categorical lookup table: 'auto' or a list of colours indexed by label */
  lut?: LutSpec | null;
  views?: ViewsOption;
  layout?: [number, number];
  size?: Size;
  cmap?: string;
  vminmax?: [number | null, number | null];
  nanColor?: string | [number, number, number] | Rgba;
  style?: StyleName;
  zoom?: number;
  procVertices?: ProcVertices;
  outline?: boolean | Record<string, unknown> | null;
  assets?: AssetSource;
}

interface HemiData {
  surf: HemisphereSurface;
  vals: Float64Array;
}

function toF32(a: ArrayLike<number>): Float32Array {
  return a instanceof Float32Array ? a : Float32Array.from(a);
}
function toU32(a: ArrayLike<number>): Uint32Array {
  return a instanceof Uint32Array ? a : Uint32Array.from(a);
}
function toF64(a: ArrayLike<number>): Float64Array {
  return a instanceof Float64Array ? a : Float64Array.from(a);
}

function extractHemi(
  mesh: VertexMesh,
  name: 'lh' | 'rh',
  scalarsName: string
): HemiData {
  const positions = toF32(mesh.positions);
  const faces = toU32(mesh.faces);
  const nV = positions.length / 3;
  if (!Number.isInteger(nV) || nV === 0) {
    throw new Error(
      `brain.three.js: ${name}.positions must contain xyz triples`
    );
  }
  for (let i = 0; i < faces.length; i++) {
    if (faces[i]! >= nV) {
      throw new Error(
        `brain.three.js: ${name}.faces references vertex ${faces[i]} but only ${nV} vertices exist`
      );
    }
  }
  let arr: ArrayLike<number> | undefined;
  const sc = mesh.scalars;
  if (sc == null) {
    throw new Error(
      `brain.three.js: ${name}.scalars is required (use { scalars: { Data: values } } or a flat array)`
    );
  }
  if (Array.isArray(sc) || ArrayBuffer.isView(sc)) {
    arr = sc as ArrayLike<number>;
  } else {
    arr = (sc as Record<string, ArrayLike<number>>)[scalarsName];
    if (arr == null) {
      throw new Error(
        `brain.three.js: ${name}.scalars has no "${scalarsName}" array. ` +
          `Available: ${Object.keys(sc as Record<string, unknown>).join(', ')}`
      );
    }
  }
  const vals = toF64(arr);
  if (vals.length !== nV) {
    throw new Error(
      `brain.three.js: ${name} scalar "${scalarsName}" has ${vals.length} values but the mesh has ${nV} vertices`
    );
  }
  return { surf: { positions, faces, nVertices: nV }, vals };
}

/**
 * plot_vertexwise — per-vertex scalar data on user-supplied L/R meshes.
 * Mirrors the Python option surface; meshes are {positions, faces, scalars}.
 */
export async function plotVertexwise(
  container: HTMLElement,
  options: VertexwiseOptions
): Promise<PlotHandle> {
  const views = resolveViews(options.views);
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const nanColor = parseColor(options.nanColor ?? [1, 1, 1]);
  const scalarsName = options.scalars ?? 'Data';

  const lh = extractHemi(options.lh, 'lh', scalarsName);
  const rh = extractHemi(options.rh, 'rh', scalarsName);
  const surfaces = { L: lh.surf, R: rh.surf };

  // categorical mode is opt-in via lut
  const isCat = options.lut != null;
  let lutColors: [number, number, number][] | null = null;
  let proc: ProcVertices;
  let vmin = 0;
  let vmax = 1;
  let cmap: ColormapTable | null = null;

  if (isCat) {
    // labels must be whole numbers (NaN allowed -> background)
    const all = new Float64Array(lh.vals.length + rh.vals.length);
    all.set(lh.vals);
    all.set(rh.vals, lh.vals.length);
    let maxLabel = 0;
    let any = false;
    for (let i = 0; i < all.length; i++) {
      const v = all[i]!;
      if (Number.isNaN(v)) continue;
      any = true;
      if (v !== Math.round(v)) {
        throw new Error(
          'brain.three.js: lut requires whole-number labels but data contains other values.'
        );
      }
      if (v > maxLabel) maxLabel = v;
    }
    if (!any) maxLabel = 0;

    let lut = options.lut;
    if (lut === 'auto') {
      lutColors = generateDistinctColors(maxLabel + 1);
    } else {
      lutColors = (lut as ReadonlyArray<string | number[] | Rgba>).map((c) => {
        const rgba = parseColor(c as Parameters<typeof parseColor>[0]);
        return [rgba[0], rgba[1], rgba[2]] as [number, number, number];
      });
    }
    if (maxLabel >= lutColors.length) {
      throw new Error(
        `brain.three.js: lut has ${lutColors.length} colors but data contains label ${maxLabel}.`
      );
    }
    // label 0 is background -> drawn with nan_color (lut[0] unused)
    vmax = lutColors.length - 1;
    proc = options.procVertices === undefined ? 'sharp' : options.procVertices;
    if (proc !== 'sharp' && proc !== null) {
      throw new Error(
        "brain.three.js: proc_vertices must be 'sharp' or null when lut is provided."
      );
    }
  } else {
    // continuous data is always plotted as is (no edge processing)
    proc = null;
    cmap = await loadColormap(options.cmap ?? 'coolwarm', options.assets ?? {});
    const vv = options.vminmax ?? [null, null];
    let lo = vv[0];
    let hi = vv[1];
    if (lo == null || hi == null) {
      let mn = Infinity;
      let mx = -Infinity;
      for (const arr of [lh.vals, rh.vals]) {
        for (let i = 0; i < arr.length; i++) {
          const v = arr[i]!;
          if (!Number.isNaN(v)) {
            if (v < mn) mn = v;
            if (v > mx) mx = v;
          }
        }
      }
      if (lo == null) lo = mn === Infinity ? 0 : mn;
      if (hi == null) hi = mx === -Infinity ? 1 : mx;
    }
    vmin = lo;
    vmax = hi;
  }

  const colorFn = isCat
    ? (vals: Float64Array) => labelsToColors(vals, lutColors!, nanColor)
    : (vals: Float64Array) => valuesToColors(vals, vmin, vmax, cmap!, nanColor);

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  addHemispherePieces(
    scene,
    'L',
    surfaces.L,
    lh.vals,
    proc,
    nanColor,
    colorFn,
    style
  );
  addHemispherePieces(
    scene,
    'R',
    surfaces.R,
    rh.vals,
    proc,
    nanColor,
    colorFn,
    style
  );

  const outlineKw = resolveOutlineKw(options.outline, style);
  if (outlineKw) addOutlineMeshes(scene, surfaces, outlineKw);
  const dotMat = addSketchDots(scene, views, surfaces, style);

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

  const rerender = (opts: Record<string, unknown>) =>
    plotVertexwise(container, { ...options, ...opts } as VertexwiseOptions);

  const handle: PlotHandle = {
    element: container,
    update(opts) {
      handle.dispose();
      return rerender(opts);
    },
    async toPNG() {
      const gl = scene.canvas;
      const stripH = strip ? Math.round(strip.height * dpr) : 0;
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
