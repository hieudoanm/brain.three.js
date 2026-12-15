import * as THREE from 'three';
import { buildAdjacency } from '../geometry/adjacency';
import { getPuzzlePieces, type MeshData } from '../geometry/puzzle';
import {
  applyDilation,
  applyInternalBlur,
  findBorderVertices,
  getSmoothMask,
} from '../geometry/smooth';
import { makeOutlineMesh } from '../geometry/outline';
import { facingValues, scatterDots } from '../geometry/sketch';
import { BrainScene } from '../render/scene';
import { makeGeometry, type SurfaceMesh } from '../render/geometry';
import { makeSurfaceMaterial } from '../render/materials';
import { SketchDotsMaterial } from '../render/dots';
import type { StyleName, ViewConfig } from '../render/types';
import { parseColor } from '../color/mapToColors';

export type ProcVertices = 'sharp' | 'blur' | null;

export interface HemisphereSurface {
  positions: Float32Array;
  faces: Uint32Array;
  nVertices: number;
}

export interface RenderedPiece {
  mesh: SurfaceMesh;
  /** 'base' = nan-color under-layer, 'data' = scalar layer, 'sharp' = subdivided */
  role: 'base' | 'data' | 'sharp';
}

/** Process one hemisphere's raw values into renderable pieces. */
export function processHemisphere(
  surf: HemisphereSurface,
  rawVals: Float64Array,
  proc: ProcVertices,
  nanColor: [number, number, number, number],
  colorFn: (values: Float64Array) => Float32Array
): Omit<RenderedPiece, 'side'>[] {
  const pos = surf.positions;
  const faces = surf.faces;
  const nV = surf.nVertices;

  if (proc === 'sharp') {
    const { pieces } = getPuzzlePieces(
      Float64Array.from(pos),
      faces,
      rawVals.subarray(0, nV)
    );
    return pieces.map((p) => ({
      role: 'sharp' as const,
      mesh: {
        positions: p.mesh.positions,
        faces: p.mesh.faces,
        colors: colorFn(p.data),
      },
    }));
  }

  // non-sharp path: blur (optional) -> dilation -> smooth-mask clip into
  // a nan-colored base layer and a data layer (clip approximated by
  // fragment discard on the interpolated mask).
  const adj = buildAdjacency(faces, nV);
  let vProc = rawVals.subarray(0, nV);
  if (proc === 'blur') {
    const border = findBorderVertices(adj, vProc, adj.edges);
    vProc = applyInternalBlur(adj, vProc, border, 3, 0.3);
  }
  const dilated = applyDilation(adj, vProc, 4);
  const guide = getSmoothMask(
    adj,
    Float64Array.from({ length: nV }, (_, i) =>
      Number.isNaN(rawVals[i]!) ? 0 : 1
    ),
    4
  );
  const mask = Float32Array.from(guide);

  const baseColors = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    baseColors[i * 4] = nanColor[0];
    baseColors[i * 4 + 1] = nanColor[1];
    baseColors[i * 4 + 2] = nanColor[2];
    baseColors[i * 4 + 3] = nanColor[3];
  }

  return [
    {
      role: 'base' as const,
      mesh: { positions: pos, faces, colors: baseColors, mask },
    },
    {
      role: 'data' as const,
      mesh: { positions: pos, faces, colors: colorFn(dilated), mask },
    },
  ];
}

/** Add a hemisphere's processed pieces to the scene. */
export function addHemispherePieces(
  scene: BrainScene,
  hemi: 'L' | 'R',
  surf: HemisphereSurface,
  vals: Float64Array,
  proc: ProcVertices,
  nanColor: [number, number, number, number],
  colorFn: (values: Float64Array) => Float32Array,
  style: StyleName
): void {
  const pieces = processHemisphere(surf, vals, proc, nanColor, colorFn);
  for (const p of pieces) {
    const clipMode = p.role === 'base' ? 1 : p.role === 'data' ? 2 : 0;
    const mesh = new THREE.Mesh(
      makeGeometry(p.mesh),
      makeSurfaceMaterial({ style, clipMode })
    );
    scene.addMesh(mesh, hemi);
  }
}

export interface OutlineSpec {
  color: [number, number, number, number];
  lineWidth: number;
  lighting: boolean;
}

/** Silhouette outlines (inflated back-face shells) for both hemispheres. */
export function addOutlineMeshes(
  scene: BrainScene,
  surfaces: Record<'L' | 'R', HemisphereSurface>,
  kw: OutlineSpec
): void {
  for (const hemi of ['L', 'R'] as const) {
    const surf = surfaces[hemi];
    const grown = makeOutlineMesh(surf.positions, surf.faces, kw.lineWidth);
    const nV = grown.positions.length / 3;
    const colors = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      colors[i * 4] = kw.color[0];
      colors[i * 4 + 1] = kw.color[1];
      colors[i * 4 + 2] = kw.color[2];
      colors[i * 4 + 3] = 1;
    }
    const geo = makeGeometry({
      positions: grown.positions,
      faces: grown.faces,
      colors,
    });
    const mat = makeSurfaceMaterial({
      style: kw.lighting ? 'default' : 'flat',
      side: THREE.BackSide,
    });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1;
    mat.polygonOffsetUnits = 1;
    scene.addMesh(new THREE.Mesh(geo, mat), hemi);
  }
}

/**
 * 'sketch' stipple dots — view-dependent, one THREE.Points per
 * view/hemisphere. Returns the shared material (set its point scale per
 * view via the renderViews onBeforeView hook) or null for other styles.
 */
export function addSketchDots(
  scene: BrainScene,
  views: [string, ViewConfig][],
  surfaces: Record<'L' | 'R', HemisphereSurface>,
  style: StyleName
): SketchDotsMaterial | null {
  if (style !== 'sketch') return null;
  const dotMat = new SketchDotsMaterial([0.1, 0.1, 0.1]);
  views.forEach(([, cfg], vi) => {
    const shown =
      cfg.side === 'both' ? (['L', 'R'] as const) : ([cfg.side] as const);
    for (const hemi of shown) {
      const surf = surfaces[hemi];
      const facing = facingValues(surf.positions, surf.faces, cfg.pos);
      const shade = new Float32Array(facing.length);
      for (let i = 0; i < facing.length; i++) {
        const t = 1 - Math.abs(facing[i]!);
        shade[i] = t * t * t;
      }
      const pts = scatterDots(
        surf.positions,
        surf.faces,
        shade,
        24,
        vi * 2 + (hemi === 'L' ? 0 : 1)
      );
      const nPts = pts.length / 3;
      if (nPts === 0) continue;
      const pos = new Float32Array(nPts * 3);
      for (let i = 0; i < nPts; i++) {
        pos[i * 3] = pts[i * 3]! + 0.3 * cfg.pos[0];
        pos[i * 3 + 1] = pts[i * 3 + 1]! + 0.3 * cfg.pos[1];
        pos[i * 3 + 2] = pts[i * 3 + 2]! + 0.3 * cfg.pos[2];
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      scene.addMesh(new THREE.Points(geo, dotMat), hemi, vi);
    }
  });
  return dotMat;
}

/** gl_PointSize scale for a view frustum: vh_px / (2 * halfHeight). */
export function dotScaleFor(
  frustumHalfHeight: number,
  cellHeightPx: number,
  dpr: number
): number {
  return (cellHeightPx * dpr) / (2 * frustumHalfHeight);
}

export const OUTLINED_STYLES = new Set(['flat', 'toon', 'sketch']);

/**
 * Translucent context brain (the 'bmesh' hull) shared by the atlas
 * plots. 'glass' renders a BackSide rim-darkened shell like Python's
 * bmesh_style='glass'.
 */
export function addContextBrain(
  scene: BrainScene,
  surfaces: Record<'L' | 'R', HemisphereSurface>,
  alpha: number,
  color: [number, number, number, number],
  bmeshStyle: 'default' | 'glass',
  shadingStyle: StyleName
): void {
  if (alpha <= 0) return;
  for (const hemi of ['L', 'R'] as const) {
    const surf = surfaces[hemi];
    const nV = surf.nVertices;
    const colors = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      colors[i * 4] = color[0];
      colors[i * 4 + 1] = color[1];
      colors[i * 4 + 2] = color[2];
      colors[i * 4 + 3] = 1;
    }
    const geo = makeGeometry({
      positions: surf.positions,
      faces: surf.faces,
      colors,
    });
    const style = bmeshStyle === 'glass' ? 'glass' : shadingStyle;
    const mat = makeSurfaceMaterial({
      style,
      opacity: alpha,
      side: bmeshStyle === 'glass' ? THREE.BackSide : THREE.FrontSide,
    });
    mat.depthWrite = bmeshStyle !== 'glass';
    scene.addMesh(new THREE.Mesh(geo, mat), hemi);
  }
}

export function isPlainDict(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function numOr(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Port of get_outline_kwargs. */
export function resolveOutlineKw(
  outline: boolean | Record<string, unknown> | null | undefined,
  style: StyleName,
  defaultWidth = 0.6
): OutlineSpec | null {
  let en: unknown = outline;
  if (en === undefined || en === null) en = OUTLINED_STYLES.has(style);
  if (en === false) return null;
  const kw: Record<string, unknown> = {
    color: 'black',
    line_width: defaultWidth,
    lighting: false,
  };
  if (isPlainDict(en)) Object.assign(kw, en);
  return {
    color: parseColor(kw.color as Parameters<typeof parseColor>[0]),
    lineWidth: numOr(kw.line_width, 0.6),
    lighting: Boolean(kw.lighting),
  };
}

/** Port of plotting.get_base_name — strip one hemisphere tag. */
export function getBaseName(name: string): string {
  const n = name.toLowerCase();
  for (const suffix of ['_l', '_r', '-lh', '-rh']) {
    if (n.endsWith(suffix)) return name.slice(0, name.length - suffix.length);
  }
  for (const prefix of ['l-', 'r-', 'l_', 'r_']) {
    if (n.startsWith(prefix)) return name.slice(prefix.length);
  }
  for (const word of ['left_', 'right_', 'left-', 'right-']) {
    if (n.startsWith(word)) return name.slice(word.length);
  }
  return name;
}

/** Port of plotting._get_side_tokens. */
export function getSideTokens(name: string): {
  isLeft: boolean;
  isRight: boolean;
} {
  const tokens = new Set(
    name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  );
  return {
    isLeft: ['left', 'l', 'lh'].some((t) => tokens.has(t)),
    isRight: ['right', 'r', 'rh'].some((t) => tokens.has(t)),
  };
}

/** Map a region/mesh name to the scene side filter ('both' when ambiguous). */
export function sideForName(name: string): 'L' | 'R' | 'both' {
  const { isLeft, isRight } = getSideTokens(name);
  if (isLeft && !isRight) return 'L';
  if (isRight && !isLeft) return 'R';
  return 'both';
}

/**
 * Generic 'sketch' stipple dots for one surface, one THREE.Points per
 * view (view-dependent, like Python's add_drawing_to_view).
 */
export function addDotsForSurface(
  scene: BrainScene,
  views: [string, ViewConfig][],
  surf: HemisphereSurface,
  side: 'L' | 'R' | 'both',
  dotMat: SketchDotsMaterial,
  seed: number,
  renderOrder?: number
): void {
  views.forEach(([, cfg], vi) => {
    // Python shows a mesh in a view unless the view's side excludes it;
    // cfg.side 'both' views (e.g. superior) show everything.
    const visible =
      cfg.side === 'both' ? true : side === 'both' || cfg.side === side;
    if (!visible) return;
    const facing = facingValues(surf.positions, surf.faces, cfg.pos);
    const shade = new Float32Array(facing.length);
    for (let i = 0; i < facing.length; i++) {
      const t = 1 - Math.abs(facing[i]!);
      shade[i] = t * t * t;
    }
    const pts = scatterDots(
      surf.positions,
      surf.faces,
      shade,
      24,
      seed * 131 + vi
    );
    const nPts = pts.length / 3;
    if (nPts === 0) return;
    const pos = new Float32Array(nPts * 3);
    for (let i = 0; i < nPts; i++) {
      pos[i * 3] = pts[i * 3]! + 0.3 * cfg.pos[0];
      pos[i * 3 + 1] = pts[i * 3 + 1]! + 0.3 * cfg.pos[1];
      pos[i * 3 + 2] = pts[i * 3 + 2]! + 0.3 * cfg.pos[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, dotMat);
    if (renderOrder !== undefined) points.renderOrder = renderOrder;
    scene.addMesh(points, side, vi);
  });
}
