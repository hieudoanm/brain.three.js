import * as THREE from 'three';
import type { AssetSource } from '../data/manifest';
import {
  loadColormap,
  sampleColormap,
  type ColormapTable,
} from '../color/colormaps';
import { parseColor } from '../color/mapToColors';
import { BrainScene } from '../render/scene';
import {
  makeColorbarStrip,
  svgToDataURLImage,
  type ColorbarStrip,
} from '../render/colorbar';
import { defaultSize, resolveLayout, resolveViews } from '../render/camera';
import type { PlotHandle, Size, StyleName, ViewsOption } from '../render/types';
import { extractVoxelwise } from '../vol/voxel';
import type { NiftiSource } from '../vol/project';
import type { VoxelShell } from '../vol/marching';
import { loadBmeshSurfaces } from '../vol/project';
import { makeOutlineMesh } from '../geometry/outline';
import {
  addContextBrain,
  addDotsForSurface,
  dotScaleFor,
  resolveOutlineKw,
  type HemisphereSurface,
} from './shared';
import { SketchDotsMaterial } from '../render/dots';

export interface VoxelwiseOptions {
  /** NIfTI volume: URL string, ArrayBuffer, Uint8Array, Blob or File */
  nii: NiftiSource;
  /** float or 'NN%' percentile string (default '95%') */
  threshold?: number | string | null;
  nLevels?: number;
  views?: ViewsOption;
  layout?: [number, number];
  size?: Size;
  cmap?: string;
  vminmax?: [number | null, number | null];
  /** Gaussian blur sigma in voxels, applied before contouring */
  blurSigma?: number;
  /** Laplacian smoothing iterations on the extracted mesh */
  smoothI?: number;
  smoothF?: number;
  style?: StyleName;
  /** context brain: bmesh name or null (default 'midthickness') */
  bmesh?: string | null;
  bmeshAlpha?: number;
  bmeshColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  /** true (default): voxels render in front of the brain (X-ray);
   *  false: the brain surface occludes the internal data */
  ignoreBmesh?: boolean;
  zoom?: number;
  outline?: boolean | Record<string, unknown> | null;
  bmeshStyle?: 'default' | 'glass';
  assets?: AssetSource;
}

type Side = 'L' | 'R' | 'both';

interface ShellVariants {
  shell: VoxelShell;
  /** filtered index buffers per side (null = empty) */
  L: Uint32Array | null;
  R: Uint32Array | null;
}

/** Keep triangles whose centroid x is < 0 (L) or > 0 (R). Shares positions. */
function clipIndices(
  positions: Float32Array,
  indices: Uint32Array,
  side: 'L' | 'R'
): Uint32Array | null {
  const keep: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]! * 3;
    const b = indices[t + 1]! * 3;
    const c = indices[t + 2]! * 3;
    const cx = (positions[a]! + positions[b]! + positions[c]!) / 3;
    if (side === 'L' ? cx < 0 : cx > 0) {
      keep.push(indices[t]!, indices[t + 1]!, indices[t + 2]!);
    }
  }
  return keep.length ? Uint32Array.from(keep) : null;
}

function shellGeometry(
  positions: Float32Array,
  indices: Uint32Array
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * plot_voxelwise — nested isosurfaces extracted from a NIfTI volume,
 * drawn inside a translucent context brain.
 */
export async function plotVoxelwise(
  container: HTMLElement,
  options: VoxelwiseOptions
): Promise<PlotHandle> {
  const views = resolveViews(options.views);
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const ignoreBmesh = options.ignoreBmesh ?? true;
  const nLevels = options.nLevels ?? 20;

  const ext = await extractVoxelwise(
    options.nii,
    {
      threshold: options.threshold ?? '95%',
      nLevels,
      blurSigma: options.blurSigma ?? 0,
      smoothI: options.smoothI ?? 0,
      smoothF: options.smoothF ?? 0,
      vminmax: options.vminmax ?? [null, null],
    },
    options.assets ?? {}
  );
  const { vmin, vmax } = ext;

  const cmap: ColormapTable = await loadColormap(
    options.cmap ?? 'coolwarm',
    options.assets ?? {}
  );

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  // context brain
  const bmeshAlpha = options.bmeshAlpha ?? 0.15;
  const bmeshColor = parseColor(options.bmeshColor ?? 'lightgray');
  const bmeshStyle = options.bmeshStyle ?? 'default';
  const bmesh =
    options.bmesh === null
      ? null
      : await loadBmeshSurfaces(
          options.bmesh ?? 'midthickness',
          options.assets ?? {}
        );
  if (bmesh) {
    addContextBrain(
      scene,
      bmesh as Record<'L' | 'R', HemisphereSurface>,
      bmeshAlpha,
      bmeshColor,
      bmeshStyle,
      style
    );
  }

  // which clip variants are needed, and which view indices show each side
  const viewIndicesFor = (side: Side): number[] =>
    views.flatMap(([, c], i) => (c.side === side ? [i] : []));
  const idxL = viewIndicesFor('L');
  const idxR = viewIndicesFor('R');
  const idxBoth = viewIndicesFor('both');
  const needL = idxL.length > 0;
  const needR = idxR.length > 0;
  const needBoth = idxBoth.length > 0;

  // Python fakes nested-shell visibility with huge VTK polygon offsets.
  // Equivalent here: draw shells in painter's order (outermost -> innermost)
  // as order-independent transparent draws with depth test/write off.
  // ignore_bmesh (X-ray): shells renderOrder above the brain so data sits
  // on top; otherwise below, so the translucent brain blends over them.
  const roBase = ignoreBmesh ? 10 : -2000;

  const variants: ShellVariants[] = ext.shells.map((shell) => ({
    shell,
    L: needL ? clipIndices(shell.positions, shell.indices, 'L') : null,
    R: needR ? clipIndices(shell.positions, shell.indices, 'R') : null,
  }));

  const rgba = new Float32Array(4);
  variants.forEach((v, rank) => {
    const t = vmax > vmin ? (v.shell.level - vmin) / (vmax - vmin) : 0;
    sampleColormap(cmap, t, rgba, 0);
    const color = new THREE.Color(rgba[0]!, rgba[1]!, rgba[2]!);
    const shellRO = roBase + rank * 2 + 1;

    const addVariant = (
      indices: Uint32Array | null,
      side: Side,
      viewIndices: number[]
    ) => {
      if (!indices || indices.length === 0 || viewIndices.length === 0) return;
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(
        shellGeometry(v.shell.positions, indices),
        mat
      );
      mesh.renderOrder = shellRO;
      scene.addMesh(mesh, side, undefined, false, null, viewIndices);
    };

    addVariant(v.L, 'L', idxL);
    addVariant(v.R, 'R', idxR);
    addVariant(v.shell.indices, 'both', idxBoth);
  });

  // ---- contour-map outlines: every line_step-th level -------------
  const outlineKw = resolveOutlineKw(options.outline, style);
  if (outlineKw) {
    const lineStep = Math.max(1, Math.floor(nLevels / 5));
    // Python enumerates each sliced list separately; first of each = 1.0
    const lineSet = new Map<number, number>();
    const posSub = ext.posLevels.filter((_, i) => i % lineStep === 0);
    const negSub = ext.negLevels.filter((_, i) => i % lineStep === 0);
    posSub.forEach((lv, i) => lineSet.set(lv, i === 0 ? 1.0 : 0.5));
    negSub.forEach((lv, i) => lineSet.set(lv, i === 0 ? 1.0 : 0.5));

    variants.forEach((v, rank) => {
      const factor = lineSet.get(v.shell.level);
      if (factor === undefined) return;
      const width = outlineKw.lineWidth * factor;
      const outlineRO = roBase + rank * 2; // drawn just before its shell
      const mk = (
        indices: Uint32Array | null,
        side: Side,
        viewIndices: number[]
      ) => {
        if (!indices || indices.length === 0 || viewIndices.length === 0)
          return;
        const grown = makeOutlineMesh(v.shell.positions, indices, width);
        const nV = grown.positions.length / 3;
        const colors = new Float32Array(nV * 4);
        for (let i = 0; i < nV; i++) {
          colors[i * 4] = outlineKw.color[0];
          colors[i * 4 + 1] = outlineKw.color[1];
          colors[i * 4 + 2] = outlineKw.color[2];
          colors[i * 4 + 3] = 1;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          'position',
          new THREE.BufferAttribute(Float32Array.from(grown.positions), 3)
        );
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
        geo.setIndex(
          new THREE.BufferAttribute(
            grown.faces.length ? grown.faces : new Uint32Array(0),
            1
          )
        );
        const mat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.BackSide,
          transparent: true,
          opacity: 1,
          depthTest: false,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = outlineRO;
        scene.addMesh(mesh, side, undefined, false, null, viewIndices);
      };
      mk(v.L, 'L', idxL);
      mk(v.R, 'R', idxR);
      mk(v.shell.indices, 'both', idxBoth);
    });
  }

  // ---- 'sketch' stipple dots on the context brain ------------------
  let dotMat: SketchDotsMaterial | null = null;
  if (style === 'sketch' && bmesh) {
    dotMat = new SketchDotsMaterial([0.1, 0.1, 0.1]);
    // Python pushes sketch lines in front of the voxel group: draw them
    // last among the transparent objects, ignoring depth entirely.
    dotMat.transparent = true;
    dotMat.depthTest = false;
    dotMat.depthWrite = false;
    dotMat.needsUpdate = true;
    addDotsForSurface(
      scene,
      views,
      {
        positions: bmesh.L.positions,
        faces: bmesh.L.faces,
        nVertices: bmesh.L.nVertices,
      },
      'L',
      dotMat,
      7,
      100000
    );
    addDotsForSurface(
      scene,
      views,
      {
        positions: bmesh.R.positions,
        faces: bmesh.R.faces,
        nVertices: bmesh.R.nVertices,
      },
      'R',
      dotMat,
      8,
      100000
    );
  }

  // ---- colorbar -----------------------------------------------------
  let strip: ColorbarStrip | null = null;
  strip = makeColorbarStrip(
    [{ table: cmap, vmin, vmax, title: 'voxel values' }],
    size.width
  );
  container.appendChild(strip.element);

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
    plotVoxelwise(container, { ...options, ...opts } as VoxelwiseOptions);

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
