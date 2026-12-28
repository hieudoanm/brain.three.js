import * as THREE from 'three';
import type { Size, ViewConfig } from './types';
import { computeViewFrustum, resolveLayout, type ViewFrustum } from './camera';

export interface SceneMesh {
  mesh: THREE.Object3D;
  /** hemisphere this mesh belongs to, for view side filtering */
  side: 'L' | 'R' | 'both';
  bounds: THREE.Box3 | null;
  /** if set, only rendered in this view index (view-dependent geometry) */
  viewIndex?: number;
  /** if set, only rendered in these view indices */
  viewIndices?: number[];
  /** if true, never rendered (still contributes to camera framing) */
  hidden?: boolean;
}

/**
 * One WebGL context rendering all views via scissor viewports —
 * the browser equivalent of pyvista's shape=(rows,cols) plotter.
 */
export class BrainScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  private camera: THREE.OrthographicCamera;
  private meshes: SceneMesh[] = [];
  private sceneObj: THREE.Scene;
  private size: Size;

  constructor(size: Size) {
    this.size = size;
    this.sceneObj = new THREE.Scene();
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(size.width, size.height, false);
    this.renderer.setClearColor(0x000000, 0);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
    this.resize(size);
  }

  get element(): HTMLCanvasElement {
    return this.canvas;
  }

  addMesh(
    mesh: THREE.Object3D,
    side: 'L' | 'R' | 'both',
    viewIndex?: number,
    hidden = false,
    boundsOverride?: THREE.Box3 | null,
    viewIndices?: number[]
  ): void {
    let bounds: THREE.Box3 | null = boundsOverride ?? null;
    if (
      bounds === null &&
      (mesh instanceof THREE.Mesh ||
        mesh instanceof THREE.Points ||
        mesh instanceof THREE.Line)
    ) {
      const geo = (mesh as THREE.Mesh).geometry;
      if (geo) {
        geo.computeBoundingBox();
        bounds = geo.boundingBox ? geo.boundingBox.clone() : null;
      }
    }
    this.meshes.push({
      mesh,
      side,
      bounds,
      ...(viewIndex !== undefined ? { viewIndex } : {}),
      ...(viewIndices !== undefined ? { viewIndices } : {}),
      ...(hidden ? { hidden: true } : {}),
    });
    this.sceneObj.add(mesh);
  }

  resize(size: Size): void {
    this.size = size;
    this.renderer.setSize(size.width, size.height, false);
    this.canvas.width = Math.round(size.width * this.renderer.getPixelRatio());
    this.canvas.height = Math.round(
      size.height * this.renderer.getPixelRatio()
    );
    this.canvas.style.width = `${size.width}px`;
    this.canvas.style.height = `${size.height}px`;
  }

  private boundsForSide(side: 'L' | 'R' | 'both'): THREE.Box3 | null {
    const box = new THREE.Box3();
    let any = false;
    for (const sm of this.meshes) {
      if (sm.viewIndex !== undefined) continue; // view-dependent overlays don't set framing
      if (sm.bounds === null) continue;
      const visible =
        side === 'both' ? true : sm.side === side || sm.side === 'both';
      if (visible) {
        box.union(sm.bounds);
        any = true;
      }
    }
    return any ? box : null;
  }

  /**
   * Render all views. `views` is the ordered list of [name, config] pairs;
   * layout is [rows, cols]. Returns nothing — draws into the canvas.
   */
  renderViews(
    views: [string, ViewConfig][],
    layout: [number, number],
    zoom: number,
    onBeforeView?: (frustum: ViewFrustum, viewIndex: number) => void
  ): void {
    const [rows, cols] = layout;
    const w = this.size.width;
    const h = this.size.height;
    const cellW = w / cols;
    const cellH = h / rows;
    // NOTE: setViewport/setScissor take CSS-pixel units — three.js
    // multiplies by pixelRatio internally, so don't apply dpr here.

    this.renderer.setScissorTest(true);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, true);

    views.forEach(([, cfg], i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      // canvas y is top-down in CSS pixels; WebGL viewport origin is bottom-left
      const x = col * cellW;
      const y = (rows - 1 - row) * cellH;
      const vw = cellW;
      const vh = cellH;

      const bounds =
        this.boundsForSide(cfg.side) ??
        new THREE.Box3(
          new THREE.Vector3(-1, -1, -1),
          new THREE.Vector3(1, 1, 1)
        );
      const frustum: ViewFrustum = computeViewFrustum(
        cfg,
        bounds,
        zoom,
        cellW / cellH
      );

      this.camera.left = -frustum.halfWidth;
      this.camera.right = frustum.halfWidth;
      this.camera.top = frustum.halfHeight;
      this.camera.bottom = -frustum.halfHeight;
      this.camera.near = frustum.near;
      this.camera.far = frustum.far;
      this.camera.position.copy(frustum.position);
      this.camera.up.copy(frustum.up);
      this.camera.lookAt(frustum.target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);

      onBeforeView?.(frustum, i);

      this.renderer.setViewport(x, y, vw, vh);
      this.renderer.setScissor(x, y, vw, vh);

      for (const sm of this.meshes) {
        const sideVisible =
          cfg.side === 'both'
            ? true
            : sm.side === cfg.side || sm.side === 'both';
        const viewVisible =
          (sm.viewIndex === undefined || sm.viewIndex === i) &&
          (sm.viewIndices === undefined || sm.viewIndices.includes(i));
        sm.mesh.visible = sm.hidden !== true && sideVisible && viewVisible;
      }
      this.renderer.render(this.sceneObj, this.camera);
    });

    // restore
    for (const sm of this.meshes) {
      sm.mesh.visible = sm.hidden !== true;
    }
    this.renderer.setScissorTest(false);
  }

  dispose(): void {
    for (const sm of this.meshes) {
      const obj = sm.mesh as THREE.Mesh;
      obj.geometry?.dispose?.();
      const mat = obj.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose?.();
    }
    this.renderer.dispose();
    this.canvas.remove();
  }
}
