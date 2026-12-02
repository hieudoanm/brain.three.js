import * as THREE from 'three';
import type { Size, ViewConfig } from './types';

/**
 * Camera/view configuration, ported from yabplot/scene.py.
 */

export const VIEW_CONFIGS: Record<string, ViewConfig> = {
  left_lateral: { pos: [-1, 0, 0], up: [0, 0, 1], side: 'L' },
  right_lateral: { pos: [1, 0, 0], up: [0, 0, 1], side: 'R' },
  left_medial: { pos: [1, 0, 0], up: [0, 0, 1], side: 'L' },
  right_medial: { pos: [-1, 0, 0], up: [0, 0, 1], side: 'R' },
  superior: { pos: [0, 0, 1], up: [0, 1, 0], side: 'both' },
  inferior: { pos: [0, 0, -1], up: [0, 1, 0], side: 'both' },
  anterior: { pos: [0, 1, 0], up: [0, 0, 1], side: 'both' },
  posterior: { pos: [0, -1, 0], up: [0, 0, 1], side: 'both' },
};

export const ALL_VIEW_NAMES = Object.keys(VIEW_CONFIGS);

export function resolveViews(
  views: string[] | Record<string, ViewConfig> | null | undefined
): [string, ViewConfig][] {
  if (views == null) {
    return ALL_VIEW_NAMES.map(
      (k) => [k, VIEW_CONFIGS[k]!] as [string, ViewConfig]
    );
  }
  if (Array.isArray(views)) {
    const out: [string, ViewConfig][] = [];
    for (const name of views) {
      const cfg = VIEW_CONFIGS[name];
      if (!cfg) {
        throw new Error(
          `brain.three.js: unknown view "${name}". ` +
            `Options: ${ALL_VIEW_NAMES.join(', ')}`
        );
      }
      out.push([name, cfg]);
    }
    return out;
  }
  return Object.entries(views);
}

/** Python layout rules: n<=1 -> 1x1, <=4 -> 1xn, <=6 -> 2x3, else ceil(n/4)x4 */
export function resolveLayout(
  nViews: number,
  layout: [number, number] | null | undefined
): [number, number] {
  if (layout) return layout;
  if (nViews <= 1) return [1, 1];
  if (nViews <= 4) return [1, nViews];
  if (nViews <= 6) return [2, 3];
  return [Math.ceil(nViews / 4), 4];
}

/** Cell size in px, matching setup_plotter's 300x250 cells. */
export const CELL_W = 300;
export const CELL_H = 250;

export function defaultSize(
  nViews: number,
  layout?: [number, number] | null
): Size {
  const [rows, cols] = resolveLayout(nViews, layout ?? null);
  return { width: cols * CELL_W, height: rows * CELL_H };
}

export interface ViewFrustum {
  /** camera position = target + viewDir * DISTANCE */
  position: THREE.Vector3;
  target: THREE.Vector3;
  up: THREE.Vector3;
  halfWidth: number;
  halfHeight: number;
  near: number;
  far: number;
}

export const CAMERA_DISTANCE = 200; // scene.py set_camera(distance=200)

const _cam = new THREE.PerspectiveCamera();
const _corner = new THREE.Vector3();
const _inv = new THREE.Matrix4();

/**
 * Fit an orthographic frustum for one view around `bounds` (world-space
 * Box3 of everything visible in that view), honouring `zoom`.
 */
export function computeViewFrustum(
  cfg: ViewConfig,
  bounds: THREE.Box3,
  zoom: number,
  cellAspect?: number
): ViewFrustum {
  const dir = new THREE.Vector3(...cfg.pos).normalize();
  const target = bounds.getCenter(new THREE.Vector3());
  const position = target.clone().addScaledVector(dir, CAMERA_DISTANCE);
  const up = new THREE.Vector3(...cfg.up);

  _cam.position.copy(position);
  _cam.up.copy(up);
  _cam.lookAt(target);
  _cam.updateMatrixWorld(true);
  _inv.copy(_cam.matrixWorldInverse);

  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;
  let minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < 8; i++) {
    _corner
      .set(
        i & 1 ? bounds.max.x : bounds.min.x,
        i & 2 ? bounds.max.y : bounds.min.y,
        i & 4 ? bounds.max.z : bounds.min.z
      )
      .applyMatrix4(_inv);
    if (_corner.x < minX) minX = _corner.x;
    if (_corner.x > maxX) maxX = _corner.x;
    if (_corner.y < minY) minY = _corner.y;
    if (_corner.y > maxY) maxY = _corner.y;
    if (_corner.z < minZ) minZ = _corner.z;
    if (_corner.z > maxZ) maxZ = _corner.z;
  }

  // view space: camera looks down -z, so scene points have z < 0.
  // ortho visible range is z in [-far, -near].
  const margin = 10;
  const near = Math.max(0.1, -maxZ - margin);
  const far = -minZ + margin;

  // fit the bounds, then expand whichever axis is relatively smaller so the
  // frustum matches the cell aspect — otherwise ortho views stretch the brain
  let halfWidth = ((maxX - minX) / 2) * 1.04 * (1 / zoom);
  let halfHeight = ((maxY - minY) / 2) * 1.04 * (1 / zoom);
  if (cellAspect !== undefined && cellAspect > 0) {
    const ratio = halfWidth / halfHeight;
    if (ratio > cellAspect) halfHeight = halfWidth / cellAspect;
    else halfWidth = halfHeight * cellAspect;
  }

  return {
    position,
    target,
    up,
    halfWidth,
    halfHeight,
    near,
    far,
  };
}
