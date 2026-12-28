#!/usr/bin/env node
/** Structural validation for the shared GLB atlas artifacts (no dependencies). */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const glbPath = join(root, 'atlases', 'brainthree20.glb');
const bytes = readFileSync(glbPath);

function fail(message) {
  console.error(`[models] invalid brainthree20.glb: ${message}`);
  process.exit(1);
}

if (bytes.length < 20) fail('file too short');
if (bytes.readUInt32LE(0) !== 0x46546c67) fail('missing glTF magic');
if (bytes.readUInt32LE(4) !== 2) fail('glTF version is not 2');
if (bytes.readUInt32LE(8) !== bytes.length) fail('length header mismatch');

const jsonLength = bytes.readUInt32LE(12);
if (bytes.readUInt32LE(16) !== 0x4e4f534a) fail('first chunk is not JSON');
const jsonEnd = 20 + jsonLength;
const document = JSON.parse(bytes.subarray(20, jsonEnd).toString('utf8'));
const binLength = bytes.readUInt32LE(jsonEnd);
if (bytes.readUInt32LE(jsonEnd + 4) !== 0x004e4942)
  fail('second chunk is not BIN');
const bin = bytes.subarray(jsonEnd + 8, jsonEnd + 8 + binLength);

const component = {
  5120: ['readInt8', 1],
  5121: ['readUInt8', 1],
  5122: ['readInt16LE', 2],
  5123: ['readUInt16LE', 2],
  5125: ['readUInt32LE', 4],
  5126: ['readFloatLE', 4],
};
const typeSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function accessorValues(index) {
  const accessor = document.accessors[index];
  const view = document.bufferViews[accessor.bufferView];
  const [method, size] = component[accessor.componentType] ?? [];
  const components = typeSize[accessor.type];
  if (!method || !components) fail(`unsupported accessor ${index}`);
  const stride = view.byteStride ?? size * components;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = new Array(accessor.count * components);
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < components; c++) {
      out[i * components + c] = bin[method](start + i * stride + c * size);
    }
  }
  return { values: out, count: accessor.count, components };
}

const nodes = document.nodes ?? [];
const rootNode = nodes.find((node) => node.extras?.atlasJson);
if (!rootNode) fail('missing Brainthree20Atlas metadata extras');
const metadata = JSON.parse(rootNode.extras.atlasJson);
if (metadata.id !== 'brainthree20') fail('atlas id mismatch');
if (metadata.coordinateUnits !== 'meters') fail('atlas is not metre-scale');
if ((metadata.regions ?? []).length !== 20) fail('expected 20 regions');
if (metadata.labelAttribute !== '_REGION') fail('missing _REGION metadata');

const meshNodes = nodes.filter((node) => node.mesh !== undefined);
if (meshNodes.length !== 2)
  fail(`expected 2 hemisphere nodes, found ${meshNodes.length}`);

let totalVertices = 0;
for (const node of meshNodes) {
  const hemi = node.extras?.hemisphere;
  if (hemi !== 'L' && hemi !== 'R')
    fail(`node ${node.name} missing hemisphere extras`);
  const primitive = document.meshes[node.mesh].primitives[0];
  for (const attr of ['POSITION', 'NORMAL', 'COLOR_0', '_REGION']) {
    if (primitive.attributes[attr] === undefined)
      fail(`${node.name} missing ${attr}`);
  }
  const positions = accessorValues(primitive.attributes.POSITION);
  const regions = accessorValues(primitive.attributes._REGION);
  const indices = accessorValues(primitive.indices);
  const colors = accessorValues(primitive.attributes.COLOR_0);
  if (positions.components !== 3) fail(`${node.name} positions are not VEC3`);
  if (regions.count !== positions.count)
    fail(`${node.name} region count mismatch`);
  if (colors.count !== positions.count)
    fail(`${node.name} color count mismatch`);
  if (indices.count % 3 !== 0) fail(`${node.name} indices are not triangles`);
  const [lo, hi] = hemi === 'L' ? [1, 10] : [11, 20];
  let maxIndex = 0;
  for (const value of indices.values) maxIndex = Math.max(maxIndex, value);
  if (maxIndex >= positions.count) fail(`${node.name} index out of range`);
  for (const value of regions.values) {
    const label = Math.round(value);
    if (label < lo || label > hi || Math.abs(value - label) > 1e-4) {
      fail(`${node.name} has out-of-range label ${value}`);
    }
  }
  totalVertices += positions.count;
}

console.log(
  `[models] brainthree20.glb ok — ${meshNodes.length} hemispheres, ${totalVertices} vertices, ${metadata.regions.length} regions`
);
