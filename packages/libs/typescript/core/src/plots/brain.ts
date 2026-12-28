import * as THREE from 'three';
import { assetBase, type AssetSource } from '../data/assets';
import {
  GLB_BRAIN_ATLAS_NAMES,
  isGlbBrainAtlas,
  loadGlbBrainAtlas,
  type GlbBrainAtlas,
  type GlbBrainMesh,
} from '../data/glb';
import { prepData, type RegionData } from '../geometry/mapValues';
import {
  connectomeEdgePolyline,
  connectomePolylineSegments,
  resolveConnectome,
  type ConnectomeOverlay,
  type ResolvedConnectome,
} from '../geometry/connectome';
import { tubeFromSegments } from '../geometry/tubes';
import {
  loadColormap,
  sampleColormap,
  type ColormapTable,
} from '../color/colormaps';
import { parseColor } from '../color/mapToColors';
import { BrainScene } from '../render/scene';
import { makeGeometry } from '../render/geometry';
import { makeSurfaceMaterial } from '../render/materials';
import { makeColorbarStrip, type ColorbarStrip } from '../render/colorbar';
import {
  defaultSize,
  normalizeViewRotation,
  resolveLayout,
  resolveViews,
  rotateViews,
} from '../render/camera';
import type {
  PlotHandle,
  Size,
  StyleName,
  ViewRotation,
  ViewsOption,
} from '../render/types';

export type Vec3 = [number, number, number];
export type Rgba = [number, number, number, number];

export interface SensorInput {
  name?: string;
  /** atlas-centered anatomical RAS millimetres: x right, y anterior, z superior */
  position: Vec3;
  value?: number;
  color?: string | [number, number, number] | Rgba;
  radius?: number;
}

export interface EEGOverlay {
  electrodes: SensorInput[];
  /** default electrode radius in mm */
  radius?: number;
  /** optional values in electrode order */
  values?: ArrayLike<number>;
}

export interface MEGSensorInput extends SensorInput {
  /** optional unit or scaled orientation vector in atlas-centered anatomical RAS coordinates */
  orientation?: Vec3;
}

export interface MEGOverlay {
  sensors: MEGSensorInput[];
  radius?: number;
  values?: ArrayLike<number>;
  showOrientations?: boolean;
  orientationLength?: number;
}

export interface FMRIOverlay {
  /** activation/statistical sample positions in atlas-centered anatomical RAS millimetres */
  points: Vec3[];
  values?: ArrayLike<number>;
  /** point size in screen pixels */
  pointSize?: number;
  opacity?: number;
}

export interface FNIRSNode {
  name?: string;
  position: Vec3;
}

export interface FNIRSChannel {
  /** source/detector indices or names */
  source: number | string;
  detector: number | string;
  value?: number;
  name?: string;
}

export interface FNIRSOverlay {
  sources: FNIRSNode[];
  detectors: FNIRSNode[];
  channels: FNIRSChannel[];
  optodeRadius?: number;
  channelRadius?: number;
  showOptodes?: boolean;
}

export interface BrainOptions {
  /** dict keyed by anatomical region name, or array in region metadata order */
  data?: RegionData | null;
  atlas?: string;
  views?: ViewsOption;
  /** initial camera orbit angles in degrees; interactive controls can update these without rebuilding geometry */
  rotation?: ViewRotation;
  layout?: [number, number];
  size?: Size;
  cmap?: string;
  vminmax?: [number | null, number | null];
  nanColor?:
    | string
    | [number, number, number]
    | { r: number; g: number; b: number; a?: number };
  style?: StyleName;
  zoom?: number;
  /** anatomical systems to include; default renders every anatomical structure */
  systems?: string[];
  /** explicit anatomical structure names to include; overrides systems when supplied */
  structures?: string[];
  showScaffold?: boolean;
  scaffoldOpacity?: number;
  eeg?: EEGOverlay;
  meg?: MEGOverlay;
  fmri?: FMRIOverlay;
  fnirs?: FNIRSOverlay;
  connectome?: ConnectomeOverlay;
  assets?: AssetSource;
}

function finiteVec3(position: Vec3, what: string): Vec3 {
  if (!position.every((value) => Number.isFinite(value))) {
    throw new Error(
      `brain.three.js: ${what} position must contain three finite numbers`
    );
  }
  return position;
}

function scalarColor(
  value: number,
  vmin: number,
  vmax: number,
  cmap: ColormapTable
): Rgba {
  const t = vmax === vmin ? 0.5 : (value - vmin) / (vmax - vmin);
  const out = new Float32Array(4);
  sampleColormap(cmap, t, out, 0);
  return [out[0]!, out[1]!, out[2]!, out[3]!];
}

function valueRange(
  values: ArrayLike<number> | undefined,
  explicit: [number | null, number | null] | undefined
): [number, number] {
  let lo = explicit?.[0];
  let hi = explicit?.[1];
  if (lo == null || hi == null) {
    let mn = Infinity;
    let mx = -Infinity;
    if (values) {
      for (let i = 0; i < values.length; i++) {
        const value = values[i]!;
        if (Number.isFinite(value)) {
          mn = Math.min(mn, value);
          mx = Math.max(mx, value);
        }
      }
    }
    if (lo == null) lo = mn === Infinity ? 0 : mn;
    if (hi == null) hi = mx === -Infinity ? 1 : mx;
  }
  return [lo, hi];
}

function overlayColor(
  input: SensorInput | undefined,
  value: number | undefined,
  fallback: string,
  vmin: number,
  vmax: number,
  cmap: ColormapTable
): Rgba {
  if (input?.color !== undefined) {
    return parseColor(input.color as Parameters<typeof parseColor>[0]);
  }
  if (value !== undefined && Number.isFinite(value)) {
    return scalarColor(value, vmin, vmax, cmap);
  }
  return parseColor(fallback);
}

function addSensorSpheres(
  scene: BrainScene,
  sensors: SensorInput[],
  values: ArrayLike<number> | undefined,
  defaultRadius: number,
  fallbackColor: string,
  cmap: ColormapTable,
  vminmax?: [number | null, number | null],
  depthTest = true,
  renderOrder = 0
): void {
  const [vmin, vmax] = valueRange(values, vminmax);
  sensors.forEach((sensor, index) => {
    const position = finiteVec3(
      sensor.position,
      `sensor ${sensor.name ?? index}`
    );
    const value = values?.[index] ?? sensor.value;
    const color = overlayColor(sensor, value, fallbackColor, vmin, vmax, cmap);
    const radius = sensor.radius ?? defaultRadius;
    const geometry = new THREE.SphereGeometry(radius, 14, 10);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color[0], color[1], color[2]),
      transparent: color[3] < 1,
      opacity: color[3],
      depthTest,
      depthWrite: depthTest && color[3] >= 1,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    mesh.position.set(position[0], position[1], position[2]);
    mesh.name = sensor.name ? `sensor:${sensor.name}` : `sensor:${index}`;
    scene.addMesh(mesh, 'both');
  });
}

function addMegOrientations(
  scene: BrainScene,
  sensors: MEGSensorInput[],
  length: number
): void {
  const positions: number[] = [];
  for (const sensor of sensors) {
    if (!sensor.orientation) continue;
    const position = finiteVec3(
      sensor.position,
      `MEG sensor ${sensor.name ?? ''}`
    );
    const orientation = finiteVec3(
      sensor.orientation,
      `MEG orientation ${sensor.name ?? ''}`
    );
    const norm = Math.hypot(orientation[0], orientation[1], orientation[2]);
    if (norm < 1e-9) continue;
    positions.push(
      position[0],
      position[1],
      position[2],
      position[0] + (orientation[0] / norm) * length,
      position[1] + (orientation[1] / norm) * length,
      position[2] + (orientation[2] / norm) * length
    );
  }
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(Float32Array.from(positions), 3)
  );
  const material = new THREE.LineBasicMaterial({ color: 0x333333 });
  scene.addMesh(new THREE.LineSegments(geometry, material), 'both');
}

function addFmriPoints(
  scene: BrainScene,
  overlay: FMRIOverlay,
  cmap: ColormapTable,
  vminmax?: [number | null, number | null]
): void {
  const positions = new Float32Array(overlay.points.length * 3);
  const colors = new Float32Array(overlay.points.length * 3);
  const [vmin, vmax] = valueRange(overlay.values, vminmax);
  overlay.points.forEach((point, index) => {
    const position = finiteVec3(point, `fMRI point ${index}`);
    positions[index * 3] = position[0];
    positions[index * 3 + 1] = position[1];
    positions[index * 3 + 2] = position[2];
    const value = overlay.values?.[index];
    const color =
      value !== undefined && Number.isFinite(value)
        ? scalarColor(value, vmin, vmax, cmap)
        : parseColor('#d62728');
    colors[index * 3] = color[0];
    colors[index * 3 + 1] = color[1];
    colors[index * 3 + 2] = color[2];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: overlay.pointSize ?? 4,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: (overlay.opacity ?? 1) < 1,
    opacity: overlay.opacity ?? 1,
    depthWrite: false,
  });
  scene.addMesh(new THREE.Points(geometry, material), 'both');
}

function nodeIndex<T extends { name?: string }>(
  nodes: T[],
  key: number | string,
  kind: string
): number {
  if (typeof key === 'number') {
    if (!Number.isInteger(key) || key < 0 || key >= nodes.length) {
      throw new Error(
        `brain.three.js: fNIRS ${kind} index ${key} is out of range`
      );
    }
    return key;
  }
  const index = nodes.findIndex((node) => node.name === key);
  if (index < 0)
    throw new Error(`brain.three.js: unknown fNIRS ${kind} "${key}"`);
  return index;
}

function addFnirsOverlay(
  scene: BrainScene,
  overlay: FNIRSOverlay,
  cmap: ColormapTable,
  vminmax?: [number | null, number | null]
): void {
  const values = overlay.channels.map((channel) => channel.value ?? Number.NaN);
  const [vmin, vmax] = valueRange(values, vminmax);
  for (const channel of overlay.channels) {
    const source =
      overlay.sources[nodeIndex(overlay.sources, channel.source, 'source')]!;
    const detector =
      overlay.detectors[
        nodeIndex(overlay.detectors, channel.detector, 'detector')
      ]!;
    const a = finiteVec3(
      source.position,
      `fNIRS source ${source.name ?? channel.source}`
    );
    const b = finiteVec3(
      detector.position,
      `fNIRS detector ${detector.name ?? channel.detector}`
    );
    const geometry = tubeFromSegments(
      Float32Array.from([...a, ...b]),
      Uint32Array.from([0, 1]),
      overlay.channelRadius ?? 1.2,
      8
    );
    const color =
      channel.value !== undefined && Number.isFinite(channel.value)
        ? scalarColor(channel.value, vmin, vmax, cmap)
        : parseColor('#2ca02c');
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color[0], color[1], color[2]),
      transparent: color[3] < 1,
      opacity: color[3],
    });
    scene.addMesh(new THREE.Mesh(geometry, material), 'both');
  }

  if (overlay.showOptodes !== false) {
    const sourceSensors = overlay.sources.map((node, index) => ({
      name: node.name ?? `S${index + 1}`,
      position: node.position,
      color: '#d62728' as const,
      radius: overlay.optodeRadius ?? 2.2,
    }));
    const detectorSensors = overlay.detectors.map((node, index) => ({
      name: node.name ?? `D${index + 1}`,
      position: node.position,
      color: '#1f77b4' as const,
      radius: overlay.optodeRadius ?? 2.2,
    }));
    addSensorSpheres(
      scene,
      sourceSensors,
      undefined,
      overlay.optodeRadius ?? 2.2,
      '#d62728',
      cmap
    );
    addSensorSpheres(
      scene,
      detectorSensors,
      undefined,
      overlay.optodeRadius ?? 2.2,
      '#1f77b4',
      cmap
    );
  }
}

function addConnectomeOverlay(
  scene: BrainScene,
  connectome: ResolvedConnectome,
  overlay: ConnectomeOverlay,
  cmap: ColormapTable,
  vminmax?: [number | null, number | null]
): void {
  const edgeValues = connectome.edges.map((edge) => edge.value ?? Number.NaN);
  const [vmin, vmax] = valueRange(edgeValues, vminmax);
  const curvature = overlay.curvature ?? 0.18;
  const curveSegments = curvature === 0 ? 1 : (overlay.curveSegments ?? 16);
  const defaultRadius = overlay.edgeRadius ?? 0.9;
  const opacityScale = overlay.opacity ?? 1;
  const depthTest = overlay.depthTest ?? false;
  const renderOrder = depthTest ? 0 : 20;

  for (const edge of connectome.edges) {
    const points = connectomeEdgePolyline(
      edge.a,
      edge.b,
      curvature,
      curveSegments
    );
    const geometry = tubeFromSegments(
      points,
      connectomePolylineSegments(points.length / 3),
      edge.radius ?? defaultRadius,
      8
    );
    const color =
      edge.color !== undefined
        ? parseColor(edge.color as Parameters<typeof parseColor>[0])
        : edge.value !== undefined && Number.isFinite(edge.value)
          ? scalarColor(edge.value, vmin, vmax, cmap)
          : parseColor('#ff7f0e');
    const opacity = color[3] * opacityScale;
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color[0], color[1], color[2]),
      transparent: opacity < 1,
      opacity,
      depthTest,
      depthWrite: depthTest && opacity >= 1,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    mesh.name = `connectome-edge:${edge.name ?? `${edge.sourceIndex}-${edge.targetIndex}`}`;
    scene.addMesh(mesh, 'both');
  }

  if (overlay.showNodes !== false) {
    const nodes: SensorInput[] = connectome.nodes.map((node) => {
      const sensor: SensorInput = {
        name: node.name ?? node.region ?? `N${node.index + 1}`,
        position: node.position,
      };
      if (node.value !== undefined) sensor.value = node.value;
      if (node.color !== undefined) {
        sensor.color = node.color;
      }
      if (node.radius !== undefined) sensor.radius = node.radius;
      return sensor;
    });
    addSensorSpheres(
      scene,
      nodes,
      undefined,
      overlay.nodeRadius ?? 2.2,
      '#ff7f0e',
      cmap,
      vminmax,
      depthTest,
      renderOrder
    );
  }
}

function includedStructures(
  atlas: GlbBrainAtlas,
  options: BrainOptions
): GlbBrainMesh[] {
  if (options.structures?.length) {
    const wanted = new Set(options.structures);
    const available = new Set(
      atlas.structures.map((structure) => structure.name)
    );
    const missing = [...wanted].filter((name) => !available.has(name));
    if (missing.length) {
      throw new Error(
        `brain.three.js: unknown brain structures: ${missing.join(', ')}`
      );
    }
    return atlas.structures.filter((structure) => wanted.has(structure.name));
  }
  if (options.systems?.length) {
    const systems = new Set(options.systems);
    return atlas.structures.filter((structure) =>
      systems.has(structure.system)
    );
  }
  return atlas.structures;
}

function regionColors(
  structure: GlbBrainMesh,
  data: Record<string, number> | null,
  cmap: ColormapTable | null,
  vmin: number,
  vmax: number,
  nanColor: Rgba
): Float32Array {
  if (!data || !cmap) return structure.colors;
  const value = data[structure.name];
  const color =
    value !== undefined && Number.isFinite(value)
      ? scalarColor(value, vmin, vmax, cmap)
      : nanColor;
  const colors = new Float32Array(structure.nVertices * 4);
  for (let i = 0; i < structure.nVertices; i++) {
    colors[i * 4] = color[0];
    colors[i * 4 + 1] = color[1];
    colors[i * 4 + 2] = color[2];
    colors[i * 4 + 3] = color[3];
  }
  return colors;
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
 * plotBrain — render the consolidated reference-derived whole-brain GLB with
 * optional region-wise anatomy data, connectomes, and EEG/MEG/fMRI/fNIRS overlays.
 * All overlay coordinates are atlas-centered anatomical RAS millimetres.
 */
export async function plotBrain(
  container: HTMLElement,
  options: BrainOptions = {}
): Promise<PlotHandle> {
  const atlasName = options.atlas ?? 'brain';
  if (!isGlbBrainAtlas(atlasName)) {
    throw new Error(
      `brain.three.js: unknown brain atlas "${atlasName}". Available: ${GLB_BRAIN_ATLAS_NAMES.join(', ')}`
    );
  }
  const base = assetBase(options.assets ?? {});
  const atlas = await loadGlbBrainAtlas(atlasName, base);
  const connectome = options.connectome
    ? resolveConnectome(options.connectome, atlas)
    : null;

  const baseViews = resolveViews(options.views);
  let rotation = normalizeViewRotation(options.rotation);
  const layout = resolveLayout(baseViews.length, options.layout ?? null);
  const size = options.size ?? defaultSize(baseViews.length, layout);
  const style = options.style ?? 'default';
  const zoom = options.zoom ?? 1.2;
  const nanColor = parseColor(options.nanColor ?? [0.72, 0.72, 0.72]);
  const cmap = await loadColormap(options.cmap ?? 'coolwarm');
  const data = prepData(options.data ?? null, atlas.regionNames);
  const regionValues = data ? Object.values(data).filter(Number.isFinite) : [];
  const overlayValues: number[] = [];
  const pushValues = (values: ArrayLike<number> | undefined) => {
    if (!values) return;
    for (let i = 0; i < values.length; i++) {
      if (Number.isFinite(values[i]!)) overlayValues.push(values[i]!);
    }
  };
  pushValues(options.eeg?.values);
  pushValues(options.meg?.values);
  pushValues(options.fmri?.values);
  pushValues(
    options.fnirs?.channels.map((channel) => channel.value ?? Number.NaN)
  );
  for (const sensor of options.eeg?.electrodes ?? []) {
    if (sensor.value !== undefined && Number.isFinite(sensor.value))
      overlayValues.push(sensor.value);
  }
  for (const sensor of options.meg?.sensors ?? []) {
    if (sensor.value !== undefined && Number.isFinite(sensor.value))
      overlayValues.push(sensor.value);
  }
  for (const node of connectome?.nodes ?? []) {
    if (node.value !== undefined) overlayValues.push(node.value);
  }
  for (const edge of connectome?.edges ?? []) {
    if (edge.value !== undefined) overlayValues.push(edge.value);
  }
  const scalarValues = [...regionValues, ...overlayValues];
  const [vmin, vmax] = valueRange(scalarValues, options.vminmax);
  const sharedRange: [number, number] = [vmin, vmax];

  const scene = new BrainScene(size);
  container.appendChild(scene.element);

  for (const structure of includedStructures(atlas, options)) {
    const mesh = new THREE.Mesh(
      makeGeometry({
        positions: structure.positions,
        faces: structure.faces,
        colors: regionColors(
          structure,
          data,
          data ? cmap : null,
          vmin,
          vmax,
          nanColor
        ),
      }),
      makeSurfaceMaterial({ style })
    );
    mesh.name = `structure:${structure.name}`;
    scene.addMesh(
      mesh,
      structure.hemisphere === 'L' || structure.hemisphere === 'R'
        ? structure.hemisphere
        : 'both'
    );
  }

  if (options.showScaffold) {
    for (const scaffold of atlas.scaffolds) {
      const mesh = new THREE.Mesh(
        makeGeometry({
          positions: scaffold.positions,
          faces: scaffold.faces,
          colors: scaffold.colors,
        }),
        makeSurfaceMaterial({
          style: 'glass',
          opacity: options.scaffoldOpacity ?? 0.16,
          side: THREE.DoubleSide,
        })
      );
      mesh.name = `scaffold:${scaffold.name}`;
      scene.addMesh(mesh, 'both');
    }
  }

  if (options.eeg) {
    addSensorSpheres(
      scene,
      options.eeg.electrodes,
      options.eeg.values,
      options.eeg.radius ?? 2.4,
      '#1e88e5',
      cmap,
      sharedRange
    );
  }
  if (options.meg) {
    addSensorSpheres(
      scene,
      options.meg.sensors,
      options.meg.values,
      options.meg.radius ?? 2.0,
      '#8e24aa',
      cmap,
      sharedRange
    );
    if (options.meg.showOrientations) {
      addMegOrientations(
        scene,
        options.meg.sensors,
        options.meg.orientationLength ?? 12
      );
    }
  }
  if (options.fmri) {
    addFmriPoints(scene, options.fmri, cmap, sharedRange);
  }
  if (options.fnirs) {
    addFnirsOverlay(scene, options.fnirs, cmap, sharedRange);
  }
  if (connectome && options.connectome) {
    addConnectomeOverlay(
      scene,
      connectome,
      options.connectome,
      cmap,
      sharedRange
    );
  }

  const overlayHasScalarData = Boolean(
    options.eeg?.values ||
    options.eeg?.electrodes.some((sensor) => sensor.value !== undefined) ||
    options.meg?.values ||
    options.meg?.sensors.some((sensor) => sensor.value !== undefined) ||
    options.fmri?.values ||
    options.fnirs?.channels.some((channel) => channel.value !== undefined) ||
    connectome?.nodes.some((node) => node.value !== undefined) ||
    connectome?.edges.some((edge) => edge.value !== undefined)
  );
  let strip: ColorbarStrip | null = null;
  if ((data && regionValues.length > 0) || overlayHasScalarData) {
    strip = makeColorbarStrip([{ table: cmap, vmin, vmax }], size.width);
    container.appendChild(strip.element);
  }

  const renderRotatedViews = () => {
    scene.renderViews(rotateViews(baseViews, rotation), layout, zoom);
  };
  const setRotation = (next: ViewRotation) => {
    rotation = normalizeViewRotation({ ...rotation, ...next });
    renderRotatedViews();
    return { ...rotation };
  };
  const rotate = (delta: ViewRotation) =>
    setRotation({
      yaw: rotation.yaw + (delta.yaw ?? 0),
      pitch: rotation.pitch + (delta.pitch ?? 0),
      roll: rotation.roll + (delta.roll ?? 0),
    });

  renderRotatedViews();

  const handle: PlotHandle = {
    element: container,
    update(opts) {
      handle.dispose();
      return plotBrain(container, {
        ...options,
        rotation,
        ...opts,
      } as BrainOptions);
    },
    setRotation,
    rotate,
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
