import * as THREE from 'three';
import { loadSubcorticalAtlas } from '../data/meshes';
import { loadBmeshSurfaces } from '../vol/project';
import {
  assetBase,
  fetchAsset,
  fetchJson,
  fetchManifest,
  i32View,
  f32View,
  u32View,
  type AssetSource,
  type LutTable,
  type Manifest,
} from '../data/manifest';
import { getAtlasRegions } from '../data/resources';
import { loadColormap, sampleColormap } from '../color/colormaps';
import { generateDistinctColors } from '../color/distinct';
import { parseColor, valuesToColors } from '../color/mapToColors';
import { tubeFromSegments } from '../geometry/tubes';
import { makeOutlineMesh } from '../geometry/outline';
import { facingValues, scatterDots } from '../geometry/sketch';
import { BrainScene } from '../render/scene';
import { makeSurfaceMaterial } from '../render/materials';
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
  isPlainDict,
  numOr,
  resolveOutlineKw,
  type HemisphereSurface,
} from './shared';
import type { PlotHandle, Size, StyleName, ViewsOption } from '../render/types';

export interface ConnectomeOptions {
  /** n×n connectivity matrix (nested arrays or flat row-major); null = nodes only */
  matrix?: ArrayLike<ArrayLike<number>> | ArrayLike<number> | null;
  /** atlas name ('aparc', 'aseg', ...); auto-detected cortical vs subcortical */
  atlas?: string;
  views?: ViewsOption;
  layout?: [number, number];
  size?: Size;
  nodeColor?:
    | 'atlas'
    | 'strength'
    | string
    | Record<string, string>
    | ArrayLike<number>
    | null;
  nodeSize?:
    number | 'strength' | ArrayLike<number> | Record<string, number> | null;
  nodeCmap?: string;
  nodeVminmax?: [number | null, number | null];
  /** float, or 'NN%' percentile of |upper-triangle| weights (default '95%') */
  edgeThreshold?: number | string;
  /** 'weight' scales by strength, or a constant float radius */
  edgeThickness?: number | 'weight';
  edgeScaling?: number;
  edgeCmap?: string;
  edgeColor?: string | null;
  edgeAlpha?: number;
  edgeVminmax?: [number | null, number | null];
  /** 0 = straight lines, else quadratic bezier bow (default 0.1) */
  edgeCurve?: number;
  directed?: boolean;
  style?: StyleName;
  /** context/centroid surface (default 'midthickness') */
  bmeshType?: string | null;
  bmeshAlpha?: number;
  bmeshColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  bmeshStyle?: 'default' | 'glass';
  zoom?: number;
  outline?: boolean | Record<string, unknown> | null;
  assets?: AssetSource;
}

type Rgb = [number, number, number];

interface NodeSpec {
  name: string;
  centroid: [number, number, number] | null; // null = NaN coords (hidden)
  radius: number;
  color: Rgb;
}

interface EdgeSpec {
  /** flat xyz of the curve control polyline */
  points: Float64Array;
  nPoints: number;
  /** per-vertex scalar (signed weight) for colormap mode */
  scalar: number;
  radius: number;
}

// ---------------------------------------------------------------------------
// numpy helpers
// ---------------------------------------------------------------------------

/** numpy.percentile with linear interpolation (method='linear'). */
export function percentileLinear(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const rank = (p / 100) * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (rank - lo);
}

function toMatrix(
  input: ConnectomeOptions['matrix'],
  n: number
): Float64Array | null {
  if (input == null) return null;
  let flat: number[];
  const first = (input as ArrayLike<unknown>)[0];
  if (ArrayBuffer.isView(first) || Array.isArray(first)) {
    // nested
    const rows = Array.from(input as ArrayLike<ArrayLike<number>>);
    flat = rows.flatMap((r) => Array.from(r));
  } else {
    flat = Array.from(input as ArrayLike<number>);
  }
  if (flat.length !== n * n) {
    throw new Error(
      `brain.three.js: matrix has ${flat.length} elements but atlas "${n}" ` +
        `regions require ${n * n} (n×n).`
    );
  }
  return Float64Array.from(flat);
}

// ---------------------------------------------------------------------------
// geometry builders
// ---------------------------------------------------------------------------

interface GeomPart {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  faces: Uint32Array;
}

/** Merge indexed triangle parts into one BufferGeometry (aColor attr). */
function mergeParts(parts: GeomPart[]): THREE.BufferGeometry {
  let nV = 0;
  let nF = 0;
  for (const p of parts) {
    nV += p.positions.length / 3;
    nF += p.faces.length;
  }
  const pos = new Float32Array(nV * 3);
  const nrm = new Float32Array(nV * 3);
  const col = new Float32Array(nV * 4);
  const faces = new Uint32Array(nF);
  let vo = 0;
  let fo = 0;
  for (const p of parts) {
    pos.set(p.positions, vo * 3);
    nrm.set(p.normals, vo * 3);
    col.set(p.colors, vo * 4);
    const nv = p.positions.length / 3;
    for (let i = 0; i < p.faces.length; i++) faces[fo + i] = p.faces[i]! + vo;
    vo += nv;
    fo += p.faces.length;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
  geo.setIndex(new THREE.BufferAttribute(faces, 1));
  return geo;
}

/** UV sphere (unit radius) transformed to `center` scaled by `radius`. */
function spherePart(
  center: [number, number, number],
  radius: number,
  color: Rgb
): GeomPart {
  const NU = 16;
  const NV = 16;
  const W = NU + 1;
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const faces: number[] = [];

  const push = (x: number, y: number, z: number) => {
    const idx = pos.length / 3;
    pos.push(
      center[0] + x * radius,
      center[1] + y * radius,
      center[2] + z * radius
    );
    const l = Math.hypot(x, y, z) || 1;
    nrm.push(x / l, y / l, z / l);
    col.push(color[0], color[1], color[2], 1);
    return idx;
  };

  // rings iy=0..NV (phi 0..pi), columns ix=0..NU (theta 0..2pi, seam dup)
  const grid: number[][] = [];
  for (let iy = 0; iy <= NV; iy++) {
    const phi = (iy / NV) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const row: number[] = [];
    for (let ix = 0; ix <= NU; ix++) {
      const th = (ix / NU) * Math.PI * 2;
      row.push(push(sp * Math.cos(th), cp, sp * Math.sin(th)));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < NV; iy++) {
    for (let ix = 0; ix < NU; ix++) {
      const a = grid[iy]![ix]!;
      const b = grid[iy]![ix + 1]!;
      const c = grid[iy + 1]![ix + 1]!;
      const d = grid[iy + 1]![ix]!;
      if (iy === 0) {
        faces.push(a, d, c);
      } else if (iy === NV - 1) {
        faces.push(a, d, b);
      } else {
        faces.push(a, d, c, a, c, b);
      }
    }
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    colors: Float32Array.from(col),
    faces: Uint32Array.from(faces),
  };
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

/**
 * plot_connectome — n×n matrix as 3D tubes + node spheres inside a
 * translucent context brain. See AUDIT.md for the option mapping.
 */
export async function plotConnectome(
  container: HTMLElement,
  options: ConnectomeOptions = {}
): Promise<PlotHandle> {
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const directed = options.directed ?? false;
  const edgeAlpha = options.edgeAlpha ?? 1.0;
  const edgeScaling = options.edgeScaling ?? 1.0;
  const edgeCurve = options.edgeCurve ?? 0.1;
  const bmeshAlpha = options.bmeshAlpha ?? 0.15;
  const bmeshColor = parseColor(options.bmeshColor ?? 'lightgray');
  const bmeshStyle = options.bmeshStyle ?? 'default';
  const bmeshType = options.bmeshType ?? 'midthickness';
  const nodeCmapName = options.nodeCmap ?? 'binary';
  const edgeCmapName = options.edgeCmap ?? 'coolwarm';

  const source = options.assets ?? {};
  const manifest = await fetchManifest(source);
  const base = assetBase(source);

  // ---- atlas detection (Python: .csv->cortical, .vtk/.gii->subcortical)
  const atlasName = options.atlas ?? 'aparc';
  let category: 'cortical' | 'subcortical';
  if (manifest.cortical[atlasName]) category = 'cortical';
  else if (manifest.subcortical?.[atlasName]) category = 'subcortical';
  else {
    throw new Error(
      `brain.three.js: atlas "${atlasName}" not found. ` +
        `cortical: ${Object.keys(manifest.cortical).join(', ')}; ` +
        `subcortical: ${Object.keys(manifest.subcortical ?? {}).join(', ')}`
    );
  }

  // ---- region names, centroids, atlas colors -------------------------
  let regionNames: string[];
  const centroids: Record<string, [number, number, number] | null> = {};
  const atlasColors = new Map<string, Rgb>();

  // context bmesh (also the cortical centroid surface)
  const bmesh =
    bmeshType === null ? null : await loadBmeshSurfaces(bmeshType, source);

  if (category === 'subcortical') {
    const atlas = await loadSubcorticalAtlas(atlasName, source);
    regionNames = [...atlas.regions].sort(); // Python: sorted(file_map)
    const genColors = generateDistinctColors(regionNames.length, 42);
    regionNames.forEach((n, i) => {
      atlasColors.set(n, genColors[i]!);
      const surf = atlas.meshes[n];
      if (!surf) {
        centroids[n] = null;
        return;
      }
      const p = surf.positions;
      const nV = surf.nVertices;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let v = 0; v < nV; v++) {
        cx += p[v * 3]!;
        cy += p[v * 3 + 1]!;
        cz += p[v * 3 + 2]!;
      }
      centroids[n] = nV ? [cx / nV, cy / nV, cz / nV] : null;
    });
  } else {
    const atlasEntry = manifest.cortical[atlasName]!;
    const regions = await getAtlasRegions(atlasName, 'cortical', source);
    const lut = await fetchJson<LutTable>(base, atlasEntry.lut);
    const [labBuf, posLBuf, faceLBuf, posRBuf, faceRBuf] = await Promise.all([
      fetchAsset(base, atlasEntry.vertexMap),
      bmesh
        ? fetchAsset(base, manifest.bmeshes[bmeshType]!.L.positions)
        : Promise.resolve(null),
      bmesh
        ? fetchAsset(base, manifest.bmeshes[bmeshType]!.L.faces)
        : Promise.resolve(null),
      bmesh
        ? fetchAsset(base, manifest.bmeshes[bmeshType]!.R.positions)
        : Promise.resolve(null),
      bmesh
        ? fetchAsset(base, manifest.bmeshes[bmeshType]!.R.faces)
        : Promise.resolve(null),
    ]);
    void faceLBuf;
    void faceRBuf;
    const labels = i32View(labBuf);

    // name -> lut color (dense lists indexed by label id)
    const nameToColor = new Map<string, Rgb>();
    for (let id = 0; id < lut.names.length; id++) {
      const nm = lut.names[id]!;
      if (nm === 'Unknown') continue;
      const c = lut.colors[id];
      if (c) nameToColor.set(nm, [c[0], c[1], c[2]]);
    }

    if (!bmesh) {
      throw new Error(
        'brain.three.js: cortical connectome centroids need a bmesh surface; ' +
          'bmeshType cannot be null for cortical atlases.'
      );
    }
    const bEntry = manifest.bmeshes[bmeshType];
    if (!bEntry) {
      throw new Error(
        `brain.three.js: unknown bmeshType "${bmeshType}". ` +
          `Available: ${Object.keys(manifest.bmeshes).join(', ')}`
      );
    }
    const nLV = bEntry.L.nVertices;
    const nRV = bEntry.R.nVertices;
    if (labels.length !== nLV + nRV) {
      throw new Error(
        `brain.three.js: atlas "${atlasName}" vertex map (${labels.length}) does ` +
          `not match bmesh "${bmeshType}" vertices (${nLV + nRV}).`
      );
    }
    const posL = f32View(posLBuf!);
    const posR = f32View(posRBuf!);
    const allPos = new Float64Array((nLV + nRV) * 3);
    for (let i = 0; i < nLV * 3; i++) allPos[i] = posL[i]!;
    for (let i = 0; i < nRV * 3; i++) allPos[nLV * 3 + i] = posR[i]!;

    // id per region name: regions[] order == lut.ids order
    const idOf = new Map<string, number>();
    regions.forEach((nm, i) => {
      const id = lut.ids[i];
      if (id !== undefined) idOf.set(nm, id);
    });

    regionNames = regions.filter((n) => n.toLowerCase() !== 'unknown');
    const sums = new Map<string, [number, number, number, number]>();
    for (let v = 0; v < labels.length; v++) {
      const lab = labels[v]!;
      // find region name for this label id
      const nm = lut.names[lab];
      if (!nm || nm === 'Unknown') continue;
      if (!regionNames.includes(nm)) continue;
      let s = sums.get(nm);
      if (!s) {
        s = [0, 0, 0, 0];
        sums.set(nm, s);
      }
      s[0] += allPos[v * 3]!;
      s[1] += allPos[v * 3 + 1]!;
      s[2] += allPos[v * 3 + 2]!;
      s[3]++;
    }
    for (const nm of regionNames) {
      const c = nameToColor.get(nm);
      if (c) atlasColors.set(nm, c);
      const s = sums.get(nm);
      centroids[nm] =
        s && s[3] > 0 ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null;
    }
  }

  const nNodes = regionNames.length;
  const idxOf = new Map(regionNames.map((n, i) => [n, i]));

  // ---- matrix + threshold --------------------------------------------
  const mat = toMatrix(options.matrix, nNodes);
  let actualThresh = 1.0;
  if (mat) {
    const th = options.edgeThreshold ?? '95%';
    if (typeof th === 'string' && th.trim().endsWith('%')) {
      const perc = parseFloat(th);
      const vals: number[] = [];
      for (let i = 0; i < nNodes; i++) {
        for (let j = i + 1; j < nNodes; j++) {
          const v = Math.abs(mat[i * nNodes + j]!);
          if (!Number.isNaN(v)) vals.push(v);
        }
      }
      actualThresh = vals.length ? percentileLinear(vals, perc) : 0;
    } else {
      actualThresh = Number(th);
    }
  }

  const at = (i: number, j: number) => mat![i * nNodes + j]!;

  // ---- node metrics (_parse_node_metrics port) ------------------------
  function parseNodeMetrics(metric: ConnectomeOptions['nodeSize']): {
    vals: Float64Array;
    isMapped: boolean;
    name: string | null;
  } {
    if (typeof metric === 'number') {
      return {
        vals: new Float64Array(nNodes).fill(metric),
        isMapped: false,
        name: null,
      };
    }
    if (metric === 'strength') {
      const res = new Float64Array(nNodes);
      for (let i = 0; i < nNodes; i++) {
        let s = 0;
        for (let j = 0; j < nNodes; j++) {
          if (i === j) continue;
          const v = Math.abs(at(i, j));
          if (Math.abs(at(i, j)) > actualThresh && !Number.isNaN(v)) s += v;
        }
        if (directed) {
          for (let j = 0; j < nNodes; j++) {
            if (i === j) continue;
            const v = Math.abs(at(j, i));
            if (Math.abs(at(j, i)) > actualThresh && !Number.isNaN(v)) s += v;
          }
        }
        res[i] = s;
      }
      return { vals: res, isMapped: true, name: 'strength' };
    }
    if (typeof metric === 'string') {
      throw new Error(
        `brain.three.js: invalid metric string '${metric}'. Only 'strength' ` +
          `is supported; pass an array/dict for custom data or a number ` +
          `for a constant.`
      );
    }
    if (isPlainDict(metric)) {
      const res = new Float64Array(nNodes);
      regionNames.forEach((n, i) => {
        const v = (metric as Record<string, number>)[n];
        res[i] = v ?? 0;
      });
      return { vals: res, isMapped: true, name: 'data' };
    }
    if (metric != null) {
      const arr = Array.from(metric as ArrayLike<number>);
      if (arr.length !== nNodes) {
        throw new Error(
          `brain.three.js: node metric length ${arr.length} does not match ` +
            `${nNodes} atlas regions.`
        );
      }
      return { vals: Float64Array.from(arr), isMapped: true, name: 'data' };
    }
    throw new Error('brain.three.js: unrecognized node metric type.');
  }

  // ---- node sizes ------------------------------------------------------
  let nodeSizeMetric = options.nodeSize ?? 'strength';
  let nodeColorMetric = options.nodeColor ?? 'strength';
  if (mat === null) {
    nodeColorMetric = 'atlas';
    nodeSizeMetric = 2.0;
  }
  const sizeParsed = parseNodeMetrics(nodeSizeMetric);
  const sizes = sizeParsed.vals;
  let sMin = Infinity;
  let sMax = -Infinity;
  for (const v of sizes) {
    if (!Number.isNaN(v)) {
      if (v < sMin) sMin = v;
      if (v > sMax) sMax = v;
    }
  }
  const nodeRadii = new Float64Array(nNodes);
  for (let i = 0; i < nNodes; i++) {
    const v = sizes[i]!;
    nodeRadii[i] = sizeParsed.isMapped
      ? sMax > sMin
        ? (4.0 * (v - sMin)) / (sMax - sMin)
        : 2.0
      : v;
    if (Number.isNaN(nodeRadii[i]!)) nodeRadii[i] = 0;
  }

  // ---- node colors -----------------------------------------------------
  const nodeColors: Rgb[] = new Array(nNodes);
  let nodeCmap: Awaited<ReturnType<typeof loadColormap>> | null = null;
  let nVmin: number | null = null;
  let nVmax: number | null = null;
  let nodeColorName: string | null = null;

  const isAtlasColor =
    nodeColorMetric === 'atlas' ||
    (typeof nodeColorMetric === 'string' && nodeColorMetric === 'atlas');
  if (isAtlasColor) {
    for (let i = 0; i < nNodes; i++) {
      nodeColors[i] = atlasColors.get(regionNames[i]!) ?? [0.8, 0.8, 0.8];
    }
  } else if (
    typeof nodeColorMetric === 'string' &&
    nodeColorMetric !== 'strength'
  ) {
    const c = parseColor(nodeColorMetric);
    for (let i = 0; i < nNodes; i++) nodeColors[i] = [c[0], c[1], c[2]];
  } else if (
    isPlainDict(nodeColorMetric) &&
    nodeColorMetric &&
    typeof Object.values(nodeColorMetric)[0] === 'string'
  ) {
    const d = nodeColorMetric as Record<string, string>;
    for (let i = 0; i < nNodes; i++) {
      nodeColors[i] = parseColor(d[regionNames[i]!] ?? 'white').slice(
        0,
        3
      ) as Rgb;
    }
  } else {
    const parsed = parseNodeMetrics(
      nodeColorMetric as ConnectomeOptions['nodeSize']
    );
    nodeColorName = parsed.name;
    nodeCmap = await loadColormap(nodeCmapName, source);
    let mn = Infinity;
    let mx = -Infinity;
    for (const v of parsed.vals) {
      if (!Number.isNaN(v)) {
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    if (mn === Infinity) {
      mn = 0;
      mx = 1;
    }
    const vv = options.nodeVminmax ?? [null, null];
    nVmin = vv[0] ?? mn;
    nVmax = vv[1] ?? mx;
    if (nVmin === nVmax) {
      nVmin -= 0.1;
      nVmax += 0.1;
    }
    const cols = valuesToColors(
      parsed.vals,
      nVmin,
      nVmax,
      nodeCmap,
      [0.8, 0.8, 0.8, 1]
    );
    for (let i = 0; i < nNodes; i++) {
      nodeColors[i] = [cols[i * 4]!, cols[i * 4 + 1]!, cols[i * 4 + 2]!];
    }
  }

  // ---- edges -------------------------------------------------------------
  interface BuiltEdge {
    geo: THREE.BufferGeometry;
    scalar: number;
  }
  const edges: BuiltEdge[] = [];
  let eVmin = Infinity;
  let eVmax = -Infinity;
  let edgeCmapTable: Awaited<ReturnType<typeof loadColormap>> | null = null;

  if (mat) {
    // surviving edge list
    const pairs: [number, number][] = [];
    for (let i = 0; i < nNodes; i++) {
      for (let j = 0; j < nNodes; j++) {
        if (!directed && j <= i) continue;
        if (i === j) continue;
        const v = Math.abs(at(i, j));
        if (!Number.isNaN(v) && v > actualThresh) pairs.push([i, j]);
      }
    }
    // undirected triu k=1 equivalent: j>i covered above; directed: i!=j
    const weights = pairs.map(([i, j]) => Math.abs(at(i, j)));
    const wMin = weights.length ? Math.min(...weights) : 0;
    const wMax = weights.length ? Math.max(...weights) : 0;

    const tVals =
      edgeCurve !== 0 ? Array.from({ length: 10 }, (_, k) => k / 9) : [0, 1];

    if (options.edgeColor == null) {
      edgeCmapTable = await loadColormap(edgeCmapName, source);
    }
    const edgeConst =
      options.edgeColor != null ? parseColor(options.edgeColor) : null;

    const tmp = new Float32Array(4);
    for (const [i, j] of pairs) {
      const val = at(i, j);
      const c1 = centroids[regionNames[i]!];
      const c2 = centroids[regionNames[j]!];
      if (!c1 || !c2 || c1.some(Number.isNaN) || c2.some(Number.isNaN))
        continue;

      const p1 = new THREE.Vector3(...c1);
      const p2 = new THREE.Vector3(...c2);
      let curvePts: THREE.Vector3[];
      if (edgeCurve !== 0) {
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const vec = p2.clone().sub(p1);
        const dist = vec.length();
        let arcMid: THREE.Vector3;
        if (directed) {
          const cross = new THREE.Vector3().crossVectors(
            vec,
            new THREE.Vector3(0, 0, 1)
          );
          arcMid =
            cross.length() > 0
              ? mid
                  .clone()
                  .add(cross.normalize().multiplyScalar(dist * edgeCurve))
              : mid.clone();
        } else {
          const nm = mid.length();
          arcMid =
            nm > 0
              ? mid.clone().sub(
                  mid
                    .clone()
                    .normalize()
                    .multiplyScalar(dist * edgeCurve)
                )
              : mid.clone();
        }
        curvePts = tVals.map((t) => {
          const a = (1 - t) * (1 - t);
          const b = 2 * (1 - t) * t;
          const c = t * t;
          return p1
            .clone()
            .multiplyScalar(a)
            .addScaledVector(arcMid, b)
            .addScaledVector(p2, c);
        });
      } else {
        curvePts = [p1, p2];
      }

      // radius
      let radius: number;
      if (options.edgeThickness === 'weight' || options.edgeThickness == null) {
        const normW =
          wMax > wMin
            ? 0.1 + (0.8 * (Math.abs(val) - wMin)) / (wMax - wMin)
            : 1.0;
        radius = normW * edgeScaling;
      } else {
        radius = Number(options.edgeThickness) * edgeScaling;
      }

      // polyline -> segments for tubeFromSegments
      const nPts = curvePts.length;
      const flat = new Float64Array(nPts * 3);
      for (let k = 0; k < nPts; k++) {
        flat[k * 3] = curvePts[k]!.x;
        flat[k * 3 + 1] = curvePts[k]!.y;
        flat[k * 3 + 2] = curvePts[k]!.z;
      }
      const segIdx = new Uint32Array((nPts - 1) * 2);
      for (let k = 0; k < nPts - 1; k++) {
        segIdx[k * 2] = k;
        segIdx[k * 2 + 1] = k + 1;
      }
      const tube = tubeFromSegments(flat, segIdx, radius, 8);

      // per-vertex color
      const nv = tube.getAttribute('position')!.count;
      const cols = new Float32Array(nv * 4);
      let rgb: [number, number, number];
      if (edgeConst) {
        rgb = [edgeConst[0], edgeConst[1], edgeConst[2]];
      } else {
        if (val < eVmin) eVmin = val;
        if (val > eVmax) eVmax = val;
        rgb = [0, 0, 0]; // filled after range known? -> two-pass below
      }
      if (edgeConst) {
        for (let k = 0; k < nv; k++) {
          cols[k * 4] = rgb[0];
          cols[k * 4 + 1] = rgb[1];
          cols[k * 4 + 2] = rgb[2];
          cols[k * 4 + 3] = 1;
        }
      }
      tube.setAttribute('aColorTmp', new THREE.BufferAttribute(cols, 4));
      edges.push({ geo: tube, scalar: val });
      void tmp;
    }
  }

  // edge colormap pass (needs final e_vmin/e_vmax first)
  let eVminF = eVmin === Infinity ? 0 : eVmin;
  let eVmaxF = eVmax === -Infinity ? 1 : eVmax;
  const evv = options.edgeVminmax ?? [null, null];
  if (edges.length && options.edgeColor == null && edgeCmapTable) {
    eVminF = evv[0] ?? eVminF;
    eVmaxF = evv[1] ?? eVmaxF;
    if (eVminF === eVmaxF) {
      eVminF -= 0.1;
      eVmaxF += 0.1;
    }
    const t = new Float32Array(4);
    for (const e of edges) {
      const tt =
        eVmaxF === eVminF ? 0 : (e.scalar - eVminF) / (eVmaxF - eVminF);
      sampleColormap(edgeCmapTable!, tt, t, 0);
      const attr = e.geo.getAttribute('aColorTmp') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let k = 0; k < arr.length; k += 4) {
        arr[k] = t[0]!;
        arr[k + 1] = t[1]!;
        arr[k + 2] = t[2]!;
        arr[k + 3] = 1;
      }
      attr.needsUpdate = true;
    }
  }

  // merge all edge tubes into one geometry
  let edgeGeo: THREE.BufferGeometry | null = null;
  if (edges.length) {
    const parts: GeomPart[] = edges.map((e) => ({
      positions: e.geo.getAttribute('position').array as Float32Array,
      normals: e.geo.getAttribute('normal').array as Float32Array,
      colors: e.geo.getAttribute('aColorTmp').array as Float32Array,
      faces: e.geo.index!.array as Uint32Array,
    }));
    edgeGeo = mergeParts(parts);
    for (const e of edges) e.geo.dispose();
  }

  // ---- nodes geometry ----------------------------------------------------
  const nodeParts: GeomPart[] = [];
  regionNames.forEach((nm, i) => {
    const c = centroids[nm];
    if (!c || nodeRadii[i]! <= 0) return;
    nodeParts.push(spherePart(c, nodeRadii[i]!, nodeColors[i]!));
  });
  const nodeGeo = nodeParts.length ? mergeParts(nodeParts) : null;

  // ---- scene ---------------------------------------------------------------
  const views = resolveViews(options.views);
  const layout = resolveLayout(views.length, options.layout ?? null);
  const size = options.size ?? defaultSize(views.length, layout);

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  // context brain
  if (bmesh) {
    addContextBrain(scene, bmesh, bmeshAlpha, bmeshColor, bmeshStyle, style);
  }

  // nodes + edges meshes
  const nodeMat = nodeGeo ? makeSurfaceMaterial({ style, opacity: 1 }) : null;
  const nodeMeshObj =
    nodeGeo && nodeMat ? new THREE.Mesh(nodeGeo, nodeMat) : null;
  if (nodeMeshObj) scene.addMesh(nodeMeshObj, 'both');

  const edgeMat = edgeGeo
    ? makeSurfaceMaterial({ style, opacity: edgeAlpha })
    : null;
  const edgeMeshObj =
    edgeGeo && edgeMat ? new THREE.Mesh(edgeGeo, edgeMat) : null;
  if (edgeMeshObj) scene.addMesh(edgeMeshObj, 'both');

  // outlines (nodes always when enabled; edges only in sketch, like Python)
  const outlineKw = resolveOutlineKw(options.outline, style, 0.4);
  if (outlineKw) {
    if (nodeGeo) {
      const grown = makeOutlineMesh(
        nodeGeo.getAttribute('position').array as Float32Array,
        nodeGeo.index!.array as Uint32Array,
        outlineKw.lineWidth
      );
      addShell(scene, grown, outlineKw, 'both');
    }
    if (style === 'sketch' && edgeGeo && edgeAlpha > 0) {
      const grown = makeOutlineMesh(
        edgeGeo.getAttribute('position').array as Float32Array,
        edgeGeo.index!.array as Uint32Array,
        0.08
      );
      const kw: OutlineKwLite = {
        ...outlineKw,
        color: outlineKw.color,
        opacity: 0.5 * edgeAlpha,
      };
      addShell(scene, grown, kw, 'both', 200);
    }
  }

  // sketch stipple dots: context + nodes (edges have no dots in Python)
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
    // node dots: facing values over the node sphere mesh
    if (nodeGeo) {
      const posArr = nodeGeo.getAttribute('position').array as Float32Array;
      const faceArr = nodeGeo.index!.array as Uint32Array;
      views.forEach(([, cfg], vi) => {
        const facing = facingValues(posArr, faceArr, cfg.pos);
        const shade = new Float32Array(facing.length);
        for (let i = 0; i < facing.length; i++) {
          const t = 1 - Math.abs(facing[i]!);
          shade[i] = t * t * t;
        }
        const pts = scatterDots(posArr, faceArr, shade, 24, vi * 7 + 3);
        const nPts = pts.length / 3;
        if (nPts === 0) return;
        const pos = new Float32Array(nPts * 3);
        for (let i = 0; i < nPts; i++) {
          pos[i * 3] = pts[i * 3]! + 0.3 * cfg.pos[0];
          pos[i * 3 + 1] = pts[i * 3 + 1]! + 0.3 * cfg.pos[1];
          pos[i * 3 + 2] = pts[i * 3 + 2]! + 0.3 * cfg.pos[2];
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        scene.addMesh(new THREE.Points(g, dotMat!), 'both', vi);
      });
    }
  }

  // ---- colorbars ---------------------------------------------------------
  const cbarSpecs = [];
  if (edgeCmapTable && edges.length && options.edgeColor == null) {
    cbarSpecs.push({
      table: edgeCmapTable,
      vmin: eVminF,
      vmax: eVmaxF,
      title: 'edge weights',
    });
  }
  if (nodeCmap) {
    cbarSpecs.push({
      table: nodeCmap,
      vmin: nVmin!,
      vmax: nVmax!,
      title: nodeColorName ? `node ${nodeColorName}` : 'nodes',
    });
  }
  let strip: ColorbarStrip | null = null;
  if (cbarSpecs.length) {
    strip = makeColorbarStrip(cbarSpecs, size.width);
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
    update(opts) {
      handle.dispose();
      return plotConnectome(container, {
        ...options,
        ...opts,
      } as ConnectomeOptions);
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
      strip?.element.remove();
    },
  };
  return handle;
}

// ---------------------------------------------------------------------------
// local helpers
// ---------------------------------------------------------------------------

interface OutlineKwLite {
  color: [number, number, number, number];
  lineWidth: number;
  lighting: boolean;
  opacity?: number;
}

function addShell(
  scene: BrainScene,
  grown: { positions: Float64Array | Float32Array; faces: Uint32Array },
  kw: OutlineKwLite,
  side: 'L' | 'R' | 'both',
  depthOffset = 0
): void {
  const nV = grown.positions.length / 3;
  const posAttr =
    grown.positions instanceof Float32Array
      ? grown.positions
      : Float32Array.from(grown.positions);
  const colors = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    colors[i * 4] = kw.color[0];
    colors[i * 4 + 1] = kw.color[1];
    colors[i * 4 + 2] = kw.color[2];
    colors[i * 4 + 3] = kw.opacity ?? 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posAttr, 3));
  geo.setIndex(new THREE.BufferAttribute(grown.faces, 1));
  geo.computeVertexNormals();
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 4));
  const mat = makeSurfaceMaterial({
    style: kw.lighting ? 'default' : 'flat',
    opacity: kw.opacity ?? 1,
    side: THREE.BackSide,
  });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = 1;
  mat.polygonOffsetUnits = depthOffset;
  scene.addMesh(new THREE.Mesh(geo, mat), side);
}
