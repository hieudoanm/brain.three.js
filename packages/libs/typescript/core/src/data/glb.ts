import { resolveAssetUrl } from './assets';

type JsonObject = Record<string, unknown>;

export interface LutTable {
  /** Dense list indexed by label id; index 0 is typically "Unknown". */
  names: string[];
  /** Dense list indexed by label id; RGB floats in [0, 1]. */
  colors: [number, number, number][];
  ids: number[];
  maxId: number;
}

export interface GlbDocument {
  json: JsonObject;
  binary: ArrayBuffer;
}

interface GlbAccessorData {
  values: Float64Array;
  count: number;
  components: number;
  componentType: number;
}

export interface GlbAtlasMetadata {
  id: string;
  version: string;
  kind?: string;
  name?: string;
  coordinateUnits?: string;
  suggestedNeuroimagingScale?: number;
  labelAttribute?: string;
  anatomicalAccuracy?: string;
  raw: JsonObject;
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objectArray(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function parseGlb(buffer: ArrayBuffer): GlbDocument {
  if (buffer.byteLength < 20)
    throw new Error('brain.three.js: GLB payload is too short');
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) {
    throw new Error('brain.three.js: not a GLB file (missing glTF magic)');
  }
  if (view.getUint32(4, true) !== 2) {
    throw new Error(
      `brain.three.js: unsupported glTF version ${view.getUint32(4, true)}`
    );
  }
  if (view.getUint32(8, true) !== buffer.byteLength) {
    throw new Error(
      'brain.three.js: GLB length header does not match byte length'
    );
  }

  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) {
    throw new Error('brain.three.js: first GLB chunk is not JSON');
  }
  const jsonStart = 20;
  const jsonEnd = jsonStart + jsonLength;
  if (jsonEnd + 8 > buffer.byteLength) {
    throw new Error('brain.three.js: GLB is missing its binary chunk');
  }
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, jsonStart, jsonLength))
  ) as JsonObject;

  const binLength = view.getUint32(jsonEnd, true);
  if (view.getUint32(jsonEnd + 4, true) !== 0x004e4942) {
    throw new Error('brain.three.js: second GLB chunk is not BIN');
  }
  const binStart = jsonEnd + 8;
  if (binStart + binLength > buffer.byteLength) {
    throw new Error('brain.three.js: GLB binary chunk is truncated');
  }
  return { json, binary: buffer.slice(binStart, binStart + binLength) };
}

function readAccessor(document: GlbDocument, index: number): GlbAccessorData {
  const accessors = objectArray(document.json.accessors);
  const bufferViews = objectArray(document.json.bufferViews);
  const accessor = accessors[index];
  if (!accessor)
    throw new Error(`brain.three.js: invalid GLB accessor index ${index}`);
  const viewIndex = numberValue(accessor.bufferView, -1);
  const bufferView = bufferViews[viewIndex];
  if (!bufferView)
    throw new Error(
      `brain.three.js: invalid GLB bufferView for accessor ${index}`
    );

  const componentType = numberValue(accessor.componentType);
  const componentSize = {
    5120: 1,
    5121: 1,
    5122: 2,
    5123: 2,
    5125: 4,
    5126: 4,
  }[componentType];
  const components = {
    SCALAR: 1,
    VEC2: 2,
    VEC3: 3,
    VEC4: 4,
    MAT2: 4,
    MAT3: 9,
    MAT4: 16,
  }[stringValue(accessor.type)];
  if (!componentSize || !components) {
    throw new Error(
      `brain.three.js: unsupported GLB accessor format for index ${index}`
    );
  }

  const count = numberValue(accessor.count);
  const tightStride = componentSize * components;
  const stride = numberValue(bufferView.byteStride, tightStride);
  const start =
    numberValue(bufferView.byteOffset) + numberValue(accessor.byteOffset);
  const data = new DataView(document.binary);
  const values = new Float64Array(count * components);

  const readComponent = (offset: number): number => {
    switch (componentType) {
      case 5120:
        return data.getInt8(offset);
      case 5121:
        return data.getUint8(offset);
      case 5122:
        return data.getInt16(offset, true);
      case 5123:
        return data.getUint16(offset, true);
      case 5125:
        return data.getUint32(offset, true);
      case 5126:
        return data.getFloat32(offset, true);
      default:
        throw new Error(
          `brain.three.js: unsupported GLB component type ${componentType}`
        );
    }
  };

  for (let item = 0; item < count; item++) {
    const itemOffset = start + item * stride;
    for (let component = 0; component < components; component++) {
      values[item * components + component] = readComponent(
        itemOffset + component * componentSize
      );
    }
  }
  return { values, count, components, componentType };
}

function atlasMetadata(json: JsonObject): {
  metadata: JsonObject;
  node: JsonObject;
} {
  for (const node of objectArray(json.nodes)) {
    const extras = isObject(node.extras) ? node.extras : null;
    const encoded = extras?.atlasJson;
    if (typeof encoded !== 'string') continue;
    const metadata = JSON.parse(encoded) as JsonObject;
    if (!isObject(metadata.lut) || !Array.isArray(metadata.regions)) {
      throw new Error(
        'brain.three.js: GLB atlas metadata is missing regions or lut'
      );
    }
    return { metadata, node };
  }
  throw new Error(
    'brain.three.js: GLB does not contain brain.three.js atlas metadata'
  );
}

function parseLut(raw: unknown): LutTable {
  if (!isObject(raw))
    throw new Error('brain.three.js: GLB atlas LUT is not an object');
  const names = Array.isArray(raw.names) ? raw.names.map(String) : [];
  const ids = Array.isArray(raw.ids)
    ? raw.ids.map((v) => Math.round(numberValue(v)))
    : [];
  const colors = Array.isArray(raw.colors)
    ? raw.colors.map((c): [number, number, number] => {
        if (!Array.isArray(c) || c.length < 3) return [1, 1, 1];
        return [
          numberValue(c[0], 1),
          numberValue(c[1], 1),
          numberValue(c[2], 1),
        ];
      })
    : [];
  if (!names.length || names.length !== colors.length) {
    throw new Error(
      'brain.three.js: GLB atlas LUT names/colors length mismatch'
    );
  }
  return {
    ids,
    names,
    colors,
    maxId: numberValue(raw.maxId, Math.max(0, ...ids)),
  };
}

function nodeHemisphere(node: JsonObject): 'L' | 'R' | null {
  const extras = isObject(node.extras) ? node.extras : null;
  const hemisphere = extras?.hemisphere;
  return hemisphere === 'L' || hemisphere === 'R' ? hemisphere : null;
}

export interface GlbBrainRegion {
  id: number;
  name: string;
  baseName: string;
  hemisphere: string;
  system: string;
  color: [number, number, number];
  ontologyId?: string;
  centroidMillimetres?: [number, number, number];
  vertexCount?: number;
  faceCount?: number;
  closedEdgeManifold?: boolean;
  raw: JsonObject;
}

export interface GlbBrainMesh {
  nodeName: string;
  role: 'anatomical_structure' | 'scalp_scaffold';
  regionId: number;
  name: string;
  baseName: string;
  hemisphere: string;
  system: string;
  ontologyId?: string;
  /** Anatomical RAS millimetre coordinates: x right, y anterior, z superior. */
  positions: Float32Array;
  faces: Uint32Array;
  labels: Int32Array;
  /** Per-vertex RGBA colors. */
  colors: Float32Array;
  nVertices: number;
}

export interface GlbBrainAtlas {
  metadata: GlbAtlasMetadata;
  regions: GlbBrainRegion[];
  regionNames: string[];
  lut: LutTable;
  structures: GlbBrainMesh[];
  scaffolds: GlbBrainMesh[];
}

export const GLB_BRAIN_ATLASES: Record<string, string> = {
  brain: 'models/brain.glb',
};

export const GLB_BRAIN_ATLAS_NAMES = Object.keys(GLB_BRAIN_ATLASES);

export function isGlbBrainAtlas(name: string): boolean {
  return name in GLB_BRAIN_ATLASES;
}

function rgbTriple(value: unknown): [number, number, number] {
  if (!Array.isArray(value) || value.length < 3) return [1, 1, 1];
  return [
    numberValue(value[0], 1),
    numberValue(value[1], 1),
    numberValue(value[2], 1),
  ];
}

function parseBrainRegions(raw: unknown): GlbBrainRegion[] {
  return objectArray(raw).map((region) => {
    const centroid = Array.isArray(region.centroidMillimetres)
      ? ([
          numberValue(region.centroidMillimetres[0]),
          numberValue(region.centroidMillimetres[1]),
          numberValue(region.centroidMillimetres[2]),
        ] as [number, number, number])
      : undefined;
    const parsed: GlbBrainRegion = {
      id: Math.round(numberValue(region.id)),
      name: stringValue(region.name),
      baseName: stringValue(region.baseName, stringValue(region.name)),
      hemisphere: stringValue(region.hemisphere),
      system: stringValue(region.system),
      color: rgbTriple(region.color),
      raw: region,
      ...(centroid ? { centroidMillimetres: centroid } : {}),
    };
    if (typeof region.ontologyId === 'string')
      parsed.ontologyId = region.ontologyId;
    if (typeof region.vertexCount === 'number')
      parsed.vertexCount = region.vertexCount;
    if (typeof region.faceCount === 'number')
      parsed.faceCount = region.faceCount;
    if (typeof region.closedEdgeManifold === 'boolean') {
      parsed.closedEdgeManifold = region.closedEdgeManifold;
    }
    return parsed;
  });
}

function copyPositionsAnatomicalMm(
  accessor: GlbAccessorData,
  coordinateScale: number
): Float32Array {
  const positions = new Float32Array(accessor.count * 3);
  for (let i = 0; i < accessor.count; i++) {
    const x = accessor.values[i * 3]!;
    const y = accessor.values[i * 3 + 1]!;
    const z = accessor.values[i * 3 + 2]!;
    positions[i * 3] = x * coordinateScale;
    positions[i * 3 + 1] = -z * coordinateScale;
    positions[i * 3 + 2] = y * coordinateScale;
  }
  return positions;
}

function copyFaces(accessor: GlbAccessorData): Uint32Array {
  const faces = new Uint32Array(accessor.count);
  for (let i = 0; i < accessor.count; i++) faces[i] = accessor.values[i]!;
  return faces;
}

function copyLabels(accessor: GlbAccessorData): Int32Array {
  const labels = new Int32Array(accessor.count);
  for (let i = 0; i < accessor.count; i++) {
    labels[i] = Math.round(accessor.values[i]!);
  }
  return labels;
}

function copyVertexColorsRgba(accessor: GlbAccessorData): Float32Array {
  const colors = new Float32Array(accessor.count * 4);
  for (let i = 0; i < accessor.count; i++) {
    const source = i * accessor.components;
    colors[i * 4] = accessor.values[source]!;
    colors[i * 4 + 1] = accessor.values[source + 1]!;
    colors[i * 4 + 2] = accessor.values[source + 2]!;
    colors[i * 4 + 3] =
      accessor.components >= 4 ? accessor.values[source + 3]! : 1;
  }
  return colors;
}

/** Parse the consolidated multimodal whole-brain GLB. */
export function parseGlbBrainAtlas(buffer: ArrayBuffer): GlbBrainAtlas {
  const document = parseGlb(buffer);
  const { metadata: rawMetadata } = atlasMetadata(document.json);
  const labelAttribute = stringValue(rawMetadata.labelAttribute, '_REGION');
  const colorAttribute = stringValue(rawMetadata.colorAttribute, 'COLOR_0');
  const coordinateScale = numberValue(
    rawMetadata.suggestedNeuroimagingScale,
    1000
  );
  const lut = parseLut(rawMetadata.lut);
  const regions = parseBrainRegions(rawMetadata.regions);
  if (!regions.length || regions.some((region) => !region.name)) {
    throw new Error('brain.three.js: brain GLB metadata has invalid regions');
  }
  const regionById = new Map(regions.map((region) => [region.id, region]));

  const meshes = objectArray(document.json.meshes);
  const structures: GlbBrainMesh[] = [];
  const scaffolds: GlbBrainMesh[] = [];
  for (const node of objectArray(document.json.nodes)) {
    if (typeof node.mesh !== 'number') continue;
    const mesh = meshes[numberValue(node.mesh, -1)];
    const primitive = mesh ? objectArray(mesh.primitives)[0] : undefined;
    if (!primitive || !isObject(primitive.attributes)) {
      throw new Error(
        `brain.three.js: brain GLB node ${stringValue(node.name)} has no mesh primitive`
      );
    }
    const attributes = primitive.attributes;
    const positionAccessor = readAccessor(
      document,
      numberValue(attributes.POSITION, -1)
    );
    const labelAccessor = readAccessor(
      document,
      numberValue(attributes[labelAttribute], -1)
    );
    const colorAccessor = readAccessor(
      document,
      numberValue(attributes[colorAttribute], -1)
    );
    const indexAccessor = readAccessor(
      document,
      numberValue(primitive.indices, -1)
    );
    if (positionAccessor.components !== 3) {
      throw new Error(
        `brain.three.js: brain GLB ${stringValue(node.name)} POSITION is not VEC3`
      );
    }
    if (labelAccessor.count !== positionAccessor.count) {
      throw new Error(
        `brain.three.js: brain GLB ${stringValue(node.name)} region-label count mismatch`
      );
    }
    if (
      colorAccessor.count !== positionAccessor.count ||
      colorAccessor.components < 3
    ) {
      throw new Error(
        `brain.three.js: brain GLB ${stringValue(node.name)} color count mismatch`
      );
    }
    if (indexAccessor.components !== 1 || indexAccessor.count % 3 !== 0) {
      throw new Error(
        `brain.three.js: brain GLB ${stringValue(node.name)} indices are not triangular`
      );
    }

    const extras = isObject(node.extras) ? node.extras : {};
    const role =
      extras.role === 'scalp_scaffold'
        ? 'scalp_scaffold'
        : 'anatomical_structure';
    const regionId = Math.round(numberValue(extras.regionId));
    const region = regionById.get(regionId);
    const parsed: GlbBrainMesh = {
      nodeName: stringValue(node.name),
      role,
      regionId,
      name:
        role === 'scalp_scaffold'
          ? stringValue(extras.scaffoldName, 'M_scalp_surface')
          : stringValue(extras.regionName, region?.name ?? 'Unknown'),
      baseName:
        role === 'scalp_scaffold'
          ? stringValue(extras.scaffoldName, 'M_scalp_surface')
          : stringValue(extras.baseName, region?.baseName ?? 'Unknown'),
      hemisphere: stringValue(extras.hemisphere, region?.hemisphere ?? 'M'),
      system: stringValue(extras.system, region?.system ?? 'modality_scaffold'),
      positions: copyPositionsAnatomicalMm(positionAccessor, coordinateScale),
      faces: copyFaces(indexAccessor),
      labels: copyLabels(labelAccessor),
      colors: copyVertexColorsRgba(colorAccessor),
      nVertices: positionAccessor.count,
    };
    if (typeof extras.ontologyId === 'string')
      parsed.ontologyId = extras.ontologyId;
    if (role === 'scalp_scaffold') scaffolds.push(parsed);
    else structures.push(parsed);
  }

  if (!structures.length) {
    throw new Error(
      'brain.three.js: brain GLB contains no anatomical structures'
    );
  }

  const metadata: GlbAtlasMetadata = {
    id: stringValue(rawMetadata.id, 'brain'),
    version: stringValue(rawMetadata.version, 'unknown'),
    raw: rawMetadata,
  };
  for (const key of [
    'kind',
    'name',
    'coordinateUnits',
    'labelAttribute',
    'anatomicalAccuracy',
  ] as const) {
    const value = rawMetadata[key];
    if (typeof value === 'string') metadata[key] = value;
  }
  if (typeof rawMetadata.suggestedNeuroimagingScale === 'number') {
    metadata.suggestedNeuroimagingScale =
      rawMetadata.suggestedNeuroimagingScale;
  }

  return {
    metadata,
    regions,
    regionNames: regions.map((region) => region.name),
    lut,
    structures,
    scaffolds,
  };
}

const glbBrainAtlasCache = new Map<string, Promise<GlbBrainAtlas>>();

export async function loadGlbBrainAtlas(
  atlas = 'brain',
  baseUrl: string
): Promise<GlbBrainAtlas> {
  const path = GLB_BRAIN_ATLASES[atlas];
  if (!path) {
    throw new Error(
      `brain.three.js: unknown brain atlas "${atlas}". Available: ${GLB_BRAIN_ATLAS_NAMES.join(', ')}`
    );
  }
  const url = resolveAssetUrl(baseUrl, path);
  let cached = glbBrainAtlasCache.get(url);
  if (!cached) {
    const loading = fetch(url).then(async (res) => {
      if (!res.ok) {
        throw new Error(
          `brain.three.js: failed to load brain GLB ${path} (${res.status}). ` +
            'Serve brain.glb as models/brain.glb under the asset base, or pass a matching assets.baseUrl.'
        );
      }
      return parseGlbBrainAtlas(await res.arrayBuffer());
    });
    loading.catch(() => {
      if (glbBrainAtlasCache.get(url) === loading) {
        glbBrainAtlasCache.delete(url);
      }
    });
    cached = loading;
    glbBrainAtlasCache.set(url, cached);
  }
  return cached;
}
