import * as THREE from 'three';
import { loadSubcorticalAtlas, type SurfaceData } from '../data/meshes';
import { loadBmeshSurfaces } from '../vol/project';
import { loadColormap, sampleColormap } from '../color/colormaps';
import { generateDistinctColors } from '../color/distinct';
import { PythonRandom } from '../color/pyrandom';
import { parseColor } from '../color/mapToColors';
import { prepData, type RegionData } from '../geometry/mapValues';
import { makeOutlineMesh } from '../geometry/outline';
import { BrainScene } from '../render/scene';
import { makeGeometry } from '../render/geometry';
import { makeSurfaceMaterial } from '../render/materials';
import { SketchDotsMaterial } from '../render/dots';
import { makeColorbarStrip, type ColorbarStrip } from '../render/colorbar';
import { defaultSize, resolveLayout, resolveViews } from '../render/camera';
import {
  addContextBrain,
  addDotsForSurface,
  dotScaleFor,
  getBaseName,
  getSideTokens,
  resolveOutlineKw,
  sideForName,
  type HemisphereSurface,
  type OutlineSpec,
} from './shared';
import type { AssetSource } from '../data/manifest';
import type { PlotHandle, Size, StyleName, ViewsOption } from '../render/types';

export interface SubcorticalOptions {
  /** dict keyed by region name, or array in atlas order; null = atlas colors */
  data?: RegionData | null;
  /** subcortical atlas name (default 'aseg'; 'custom' for a converted custom atlas) */
  atlas?: string;
  views?: ViewsOption;
  layout?: [number, number];
  size?: Size;
  cmap?: string;
  vminmax?: [number | null, number | null];
  nanColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  /** opacity of regions with no data (0 hides them) */
  nanAlpha?: number;
  style?: StyleName;
  /** context brain: bmesh name or null to disable (default 'midthickness') */
  bmesh?: string | null;
  bmeshAlpha?: number;
  bmeshColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  /** 'default' uniform transparency, 'glass' clear-middle context */
  bmeshStyle?: 'default' | 'glass';
  zoom?: number;
  /** seed for atlas-mode region colors (default 42) */
  atlasColorSeed?: number;
  /** bilateral region pairs share one color in atlas mode */
  sharedHemisphereColors?: boolean;
  outline?: boolean | Record<string, unknown> | null;
  /** render each region+view as its own transparent PNG (returns dataURLs) */
  plotRegionsSeparately?: boolean;
  assets?: AssetSource;
}

interface RegionSpec {
  name: string;
  surf: SurfaceData;
  side: 'L' | 'R' | 'both';
  /** rgb color + material opacity */
  color: [number, number, number];
  opacity: number;
}

function solidColors(
  nV: number,
  color: [number, number, number]
): Float32Array {
  const colors = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    colors[i * 4] = color[0];
    colors[i * 4 + 1] = color[1];
    colors[i * 4 + 2] = color[2];
    colors[i * 4 + 3] = 1;
  }
  return colors;
}

/** Uniform-colour mesh for one region. */
function regionMesh(spec: RegionSpec, style: StyleName): THREE.Mesh {
  const geo = makeGeometry({
    positions: spec.surf.positions,
    faces: spec.surf.faces,
    colors: solidColors(spec.surf.nVertices, spec.color),
  });
  return new THREE.Mesh(
    geo,
    makeSurfaceMaterial({ style, opacity: spec.opacity })
  );
}

/** Inflated back-face silhouette shell around one closed mesh. */
function outlineMeshFor(
  surf: SurfaceData,
  kw: OutlineSpec,
  side: 'L' | 'R' | 'both',
  scene: BrainScene
): void {
  const grown = makeOutlineMesh(surf.positions, surf.faces, kw.lineWidth);
  const nV = grown.positions.length / 3;
  const geo = makeGeometry({
    positions: grown.positions,
    faces: grown.faces,
    colors: solidColors(nV, [kw.color[0], kw.color[1], kw.color[2]]),
  });
  const mat = makeSurfaceMaterial({
    style: kw.lighting ? 'default' : 'flat',
    side: THREE.BackSide,
  });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = 1;
  mat.polygonOffsetUnits = 1;
  scene.addMesh(new THREE.Mesh(geo, mat), side);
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

async function sceneToPNG(scene: BrainScene): Promise<string> {
  return scene.canvas.toDataURL('image/png');
}

/**
 * plot_subcortical — atlas-driven subcortical structures on a context
 * brain. See AUDIT.md for the full option mapping.
 */
export async function plotSubcortical(
  container: HTMLElement,
  options: SubcorticalOptions = {}
): Promise<PlotHandle | string[]> {
  const atlasName = options.atlas ?? 'aseg';
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const nanAlpha = options.nanAlpha ?? 1.0;
  const seed = options.atlasColorSeed ?? 42;
  const nanColor = parseColor(options.nanColor ?? '#cccccc');
  const bmeshAlpha = options.bmeshAlpha ?? 0.15;
  const bmeshColor = parseColor(options.bmeshColor ?? 'lightgray');
  const bmeshStyle = options.bmeshStyle ?? 'default';
  const separate = options.plotRegionsSeparately ?? false;

  const atlas = await loadSubcorticalAtlas(atlasName, options.assets ?? {});
  const regionNames = atlas.regions;

  // ---- data / colors -------------------------------------------------
  const isCat = options.data == null;
  const dataDict = isCat ? null : prepData(options.data, regionNames);

  let cmap = null as Awaited<ReturnType<typeof loadColormap>> | null;
  let vmin = 0;
  let vmax = 1;
  if (!isCat) {
    cmap = await loadColormap(options.cmap ?? 'coolwarm', options.assets ?? {});
    const vv = options.vminmax ?? [null, null];
    const vals = regionNames.map((n) => dataDict?.[n] ?? NaN);
    const valid = vals.filter((v) => !Number.isNaN(v));
    vmin = vv[0] ?? (valid.length ? Math.min(...valid) : 0);
    vmax = vv[1] ?? (valid.length ? Math.max(...valid) : 1);
  }

  // atlas-mode region colors (one per unique key)
  let atlasColorOf: Map<string, [number, number, number]> | null = null;
  if (isCat) {
    const keys = options.sharedHemisphereColors
      ? [...new Set(regionNames.map(getBaseName))]
      : [...new Set(regionNames)];
    const keyColors: [number, number, number][] = [];
    if (options.cmap == null) {
      for (const c of generateDistinctColors(keys.length, seed)) {
        keyColors.push(c);
      }
    } else {
      cmap = await loadColormap(options.cmap, options.assets ?? {});
      const tmp = new Float32Array(4);
      for (let i = 0; i < keys.length; i++) {
        sampleColormap(
          cmap,
          keys.length === 1 ? 0 : i / (keys.length - 1),
          tmp,
          0
        );
        keyColors.push([tmp[0]!, tmp[1]!, tmp[2]!]);
      }
      new PythonRandom(seed).shuffle(keyColors);
    }
    atlasColorOf = new Map(keys.map((k, i) => [k, keyColors[i]!]));
  }

  const specs: RegionSpec[] = regionNames.map((name) => {
    const surf = atlas.meshes[name];
    if (!surf) {
      throw new Error(`brain.three.js: atlas region "${name}" has no mesh`);
    }
    const side = sideForName(name);
    if (!isCat) {
      const val = dataDict?.[name];
      const hasVal = val !== undefined && !Number.isNaN(val);
      let color: [number, number, number];
      if (hasVal) {
        const t = vmax === vmin ? 0 : ((val as number) - vmin) / (vmax - vmin);
        const tmp = new Float32Array(4);
        sampleColormap(cmap!, t, tmp, 0);
        color = [tmp[0]!, tmp[1]!, tmp[2]!];
      } else {
        color = [nanColor[0], nanColor[1], nanColor[2]];
      }
      return { name, surf, side, color, opacity: hasVal ? 1 : nanAlpha };
    }
    const key = options.sharedHemisphereColors ? getBaseName(name) : name;
    return {
      name,
      surf,
      side,
      color: atlasColorOf!.get(key)!,
      opacity: 1,
    };
  });

  // outline rule shared by both paths (Python: flat+separate defaults off)
  const outlineKw = resolveOutlineKw(
    separate && style === 'flat' && options.outline == null
      ? false
      : options.outline,
    style
  );

  const views = resolveViews(options.views);

  // ---- separate mode: one transparent PNG per region+view -----------
  if (separate) {
    const cellSize = options.size ?? { width: 700, height: 600 };
    const out: string[] = [];
    const bmesh =
      options.bmesh === null
        ? null
        : await loadBmeshSurfaces(
            options.bmesh ?? 'midthickness',
            options.assets ?? {}
          );
    for (const [, cfg] of views) {
      for (const spec of specs) {
        // Python side filter for the separate loop
        const { isLeft, isRight } = getSideTokens(spec.name);
        if (cfg.side === 'L' && isRight && !isLeft) continue;
        if (cfg.side === 'R' && isLeft && !isRight) continue;

        const scene = new BrainScene(cellSize);
        try {
          if (bmesh) {
            addContextBrain(
              scene,
              bmesh,
              bmeshAlpha,
              bmeshColor,
              bmeshStyle,
              style
            );
          }
          // add every region so the camera frames on the whole atlas,
          // then hide all but the target (Python does the same)
          for (const other of specs) {
            scene.addMesh(
              regionMesh(other, style),
              other.side,
              undefined,
              other !== spec
            );
          }
          if (outlineKw && spec.opacity === 1) {
            outlineMeshFor(spec.surf, outlineKw, spec.side, scene);
          }
          if (style === 'sketch') {
            const dotMat = new SketchDotsMaterial([0, 0, 0], spec.opacity);
            addDotsForSurface(
              scene,
              [['view', cfg]],
              spec.surf as HemisphereSurface,
              spec.side,
              dotMat,
              specs.indexOf(spec) + 1
            );
          }
          scene.renderViews([['view', cfg]], [1, 1], zoom);
          out.push(await sceneToPNG(scene));
        } finally {
          scene.dispose();
        }
      }
    }
    return out;
  }

  // ---- combined mode -------------------------------------------------
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  const bmesh =
    options.bmesh === null
      ? null
      : await loadBmeshSurfaces(
          options.bmesh ?? 'midthickness',
          options.assets ?? {}
        );
  if (bmesh) {
    addContextBrain(scene, bmesh, bmeshAlpha, bmeshColor, bmeshStyle, style);
  }

  for (const spec of specs) {
    if (spec.opacity <= 0) continue;
    scene.addMesh(regionMesh(spec, style), spec.side);
  }

  // silhouette outlines around opaque regions (Python skips transparent)
  if (outlineKw) {
    for (const spec of specs) {
      if (spec.opacity !== 1) continue;
      outlineMeshFor(spec.surf, outlineKw, spec.side, scene);
    }
  }

  // 'sketch' stipple dots: context (grey, 0.5) + per-region (black)
  let dotMat: SketchDotsMaterial | null = null;
  let ctxDotMat: SketchDotsMaterial | null = null;
  if (style === 'sketch') {
    dotMat = new SketchDotsMaterial([0, 0, 0]);
    ctxDotMat = new SketchDotsMaterial([0.33, 0.33, 0.33], 0.5);
    if (bmesh) {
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
    specs.forEach((spec, si) => {
      if (spec.opacity <= 0) return;
      addDotsForSurface(
        scene,
        views,
        spec.surf as HemisphereSurface,
        spec.side,
        dotMat!,
        si + 1
      );
    });
  }

  // colorbar for data mode
  let strip: ColorbarStrip | null = null;
  if (!isCat && cmap) {
    strip = makeColorbarStrip([{ table: cmap, vmin, vmax }], size.width);
    container.appendChild(strip.element);
  }

  const cellH = size.height / layout[0];
  const dpr = scene.renderer.getPixelRatio();
  const scaleDots = (fr: { halfHeight: number }) => {
    const s = dotScaleFor(fr.halfHeight, cellH, dpr);
    dotMat?.setPointScale(s);
    ctxDotMat?.setPointScale(s);
  };
  scene.renderViews(
    views,
    layout,
    zoom,
    dotMat || ctxDotMat ? scaleDots : undefined
  );

  const handle: PlotHandle = {
    element: container,
    async update(opts) {
      handle.dispose();
      const r = await plotSubcortical(container, {
        ...options,
        ...opts,
      } as SubcorticalOptions);
      return Array.isArray(r) ? handle : r;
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
          const img = await svgToDataURL(item.svg);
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
      strip?.element.remove();
    },
  };
  return handle;
}
