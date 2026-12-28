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

export interface GlbCorticalAtlas {
  metadata: GlbAtlasMetadata;
  regions: string[];
  labels: Int32Array;
  lut: LutTable;
  surfaces: {
    L: { positions: Float32Array; faces: Uint32Array; nVertices: number };
    R: { positions: Float32Array; faces: Uint32Array; nVertices: number };
  };
}

export const GLB_CORTICAL_ATLASES: Record<string, string> = {
  brainthree20: 'models/brainthree20.glb',
};

export const GLB_CORTICAL_ATLAS_NAMES = Object.keys(GLB_CORTICAL_ATLASES);

export function isGlbCorticalAtlas(name: string): boolean {
  return name in GLB_CORTICAL_ATLASES;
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

export function parseGlbCorticalAtlas(buffer: ArrayBuffer): GlbCorticalAtlas {
  const document = parseGlb(buffer);
  const { metadata: rawMetadata } = atlasMetadata(document.json);
  const labelAttribute = stringValue(rawMetadata.labelAttribute, '_REGION');
  const coordinateScale = numberValue(
    rawMetadata.suggestedNeuroimagingScale,
    1000
  );
  const lut = parseLut(rawMetadata.lut);
  const regions = objectArray(rawMetadata.regions).map((region) =>
    stringValue(region.name)
  );
  if (!regions.length || regions.some((name) => !name)) {
    throw new Error(
      'brain.three.js: GLB atlas metadata has invalid region names'
    );
  }

  const meshes = objectArray(document.json.meshes);
  type SurfaceWithLabels = GlbCorticalAtlas['surfaces']['L'] & {
    labels: Int32Array;
  };
  const surfaces: Partial<Record<'L' | 'R', SurfaceWithLabels>> = {};
  for (const node of objectArray(document.json.nodes)) {
    const hemisphere = nodeHemisphere(node);
    if (!hemisphere) continue;
    const meshIndex = numberValue(node.mesh, -1);
    const mesh = meshes[meshIndex];
    const primitive = mesh ? objectArray(mesh.primitives)[0] : undefined;
    if (!primitive || !isObject(primitive.attributes)) {
      throw new Error(
        `brain.three.js: GLB ${hemisphere} hemisphere has no mesh primitive`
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
    const indexAccessor = readAccessor(
      document,
      numberValue(primitive.indices, -1)
    );
    if (positionAccessor.components !== 3) {
      throw new Error(`brain.three.js: GLB ${hemisphere} POSITION is not VEC3`);
    }
    if (labelAccessor.count !== positionAccessor.count) {
      throw new Error(
        `brain.three.js: GLB ${hemisphere} region-label count mismatch`
      );
    }
    if (indexAccessor.components !== 1 || indexAccessor.count % 3 !== 0) {
      throw new Error(
        `brain.three.js: GLB ${hemisphere} indices are not triangular`
      );
    }

    const positions = new Float32Array(positionAccessor.count * 3);
    for (let i = 0; i < positionAccessor.count; i++) {
      const x = positionAccessor.values[i * 3]!;
      const y = positionAccessor.values[i * 3 + 1]!;
      const z = positionAccessor.values[i * 3 + 2]!;
      positions[i * 3] = x * coordinateScale;
      positions[i * 3 + 1] = -z * coordinateScale;
      positions[i * 3 + 2] = y * coordinateScale;
    }
    const faces = new Uint32Array(indexAccessor.count);
    for (let i = 0; i < indexAccessor.count; i++) {
      faces[i] = indexAccessor.values[i]!;
    }
    const hemisphereLabels = new Int32Array(labelAccessor.count);
    for (let i = 0; i < labelAccessor.count; i++) {
      hemisphereLabels[i] = Math.round(labelAccessor.values[i]!);
    }
    surfaces[hemisphere] = {
      positions,
      faces,
      nVertices: positionAccessor.count,
      labels: hemisphereLabels,
    };
  }

  if (!surfaces.L || !surfaces.R) {
    throw new Error(
      'brain.three.js: GLB must contain both L and R hemisphere meshes'
    );
  }
  const labelsL = surfaces.L.labels;
  const labelsR = surfaces.R.labels;
  const labels = new Int32Array(labelsL.length + labelsR.length);
  labels.set(labelsL, 0);
  labels.set(labelsR, labelsL.length);

  const metadata: GlbAtlasMetadata = {
    id: stringValue(rawMetadata.id, 'unknown'),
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
    labels,
    lut,
    surfaces: {
      L: {
        positions: surfaces.L.positions,
        faces: surfaces.L.faces,
        nVertices: surfaces.L.nVertices,
      },
      R: {
        positions: surfaces.R.positions,
        faces: surfaces.R.faces,
        nVertices: surfaces.R.nVertices,
      },
    },
  };
}

const glbAtlasCache = new Map<string, Promise<GlbCorticalAtlas>>();

export async function loadGlbCorticalAtlas(
  atlas = 'brainthree20',
  baseUrl: string
): Promise<GlbCorticalAtlas> {
  const path = GLB_CORTICAL_ATLASES[atlas];
  if (!path) {
    throw new Error(
      `brain.three.js: unknown GLB cortical atlas "${atlas}". Available: ${GLB_CORTICAL_ATLAS_NAMES.join(', ')}`
    );
  }
  const url = resolveAssetUrl(baseUrl, path);
  let cached = glbAtlasCache.get(url);
  if (!cached) {
    cached = fetch(url).then(async (res) => {
      if (!res.ok) {
        throw new Error(
          `brain.three.js: failed to load GLB atlas ${path} (${res.status}). ` +
            'Serve brainthree20.glb as models/brainthree20.glb under the asset base, or pass a matching assets.baseUrl.'
        );
      }
      return parseGlbCorticalAtlas(await res.arrayBuffer());
    });
    glbAtlasCache.set(url, cached);
  }
  return cached;
}
