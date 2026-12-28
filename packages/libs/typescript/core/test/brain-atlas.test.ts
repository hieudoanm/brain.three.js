import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadGlbBrainAtlas, parseGlbBrainAtlas } from '../src/data/glb';

const ASSETS = fileURLToPath(new URL('../assets', import.meta.url));
const SOURCE_MODELS = fileURLToPath(
  new URL('../../../../models/atlases', import.meta.url)
);
const GLB = join(ASSETS, 'models', 'brain.glb');

const MIME: Record<string, string> = {
  '.glb': 'model/gltf-binary',
};

let server: Server;
let baseUrl: string;
let modelRequests = 0;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    if ((req.url ?? '').endsWith('/models/brain.glb')) modelRequests += 1;
    const pathname = normalize(
      decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    ).replace(/^[/\\]+/, '');
    const file = join(ASSETS, pathname);
    if (!file.startsWith(ASSETS)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/`;
});

afterAll(() => server.close());

async function parsePackaged() {
  const bytes = await readFile(GLB);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  return parseGlbBrainAtlas(buffer);
}

function meanAxis(positions: Float32Array, axis: number): number {
  let sum = 0;
  let count = 0;
  for (let index = axis; index < positions.length; index += 3) {
    sum += positions[index]!;
    count += 1;
  }
  return sum / count;
}

describe('consolidated multimodal brain.glb', () => {
  it('keeps the packaged GLB in sync with packages/models', async () => {
    const shared = await readFile(join(SOURCE_MODELS, 'brain.glb'));
    const packaged = await readFile(GLB);
    expect(packaged.equals(shared)).toBe(true);
  });

  it('parses detailed anatomy, ontology metadata, labels, colors, and scaffold', async () => {
    const atlas = await parsePackaged();
    expect(atlas.metadata.id).toBe('brain');
    expect(atlas.metadata.version).toBe('0.0.1');
    expect(atlas.metadata.raw.schema).toBe(
      'brain.three.js/glb-multimodal-atlas'
    );
    expect(atlas.regions).toHaveLength(283);
    expect(atlas.regionNames).toContain('L_precentral_gyrus');
    expect(atlas.regionNames).toContain('R_precentral_gyrus');
    expect(atlas.structures).toHaveLength(283);
    expect(atlas.scaffolds).toHaveLength(1);
    expect(atlas.lut.names).toHaveLength(284);
    expect(atlas.lut.maxId).toBe(283);

    const vertices = atlas.structures.reduce(
      (sum, mesh) => sum + mesh.nVertices,
      0
    );
    const faces = atlas.structures.reduce(
      (sum, mesh) => sum + mesh.faces.length / 3,
      0
    );
    expect(vertices).toBeGreaterThan(300000);
    expect(faces).toBeGreaterThan(600000);

    const systems = new Set(atlas.structures.map((mesh) => mesh.system));
    for (const system of [
      'cortical',
      'subcortical',
      'thalamic',
      'cerebellar',
      'brainstem',
      'white_matter_tract',
      'ventricular',
    ]) {
      expect(systems.has(system)).toBe(true);
    }

    const precentral = atlas.structures.find(
      (mesh) => mesh.name === 'L_precentral_gyrus'
    )!;
    expect(
      precentral.labels.every((label) => label === precentral.regionId)
    ).toBe(true);
    expect(precentral.colors).toHaveLength(precentral.nVertices * 4);
    expect(Math.max(...precentral.faces)).toBeLessThan(precentral.nVertices);
  });

  it('uses anatomical RAS millimetre coordinates', async () => {
    const atlas = await parsePackaged();
    const precentral = atlas.structures.find(
      (mesh) => mesh.name === 'L_precentral_gyrus'
    )!;
    const occipital = atlas.structures.find(
      (mesh) => mesh.name === 'L_occipital_pole'
    )!;
    const temporal = atlas.structures.find(
      (mesh) => mesh.name === 'L_temporal_pole'
    )!;
    expect(meanAxis(precentral.positions, 0)).toBeLessThan(0);
    expect(meanAxis(precentral.positions, 2)).toBeGreaterThan(30);
    expect(meanAxis(occipital.positions, 1)).toBeLessThan(
      meanAxis(temporal.positions, 1)
    );

    const scaffold = atlas.scaffolds[0]!;
    expect(scaffold.name).toBe('M_scalp_surface');
    expect(scaffold.role).toBe('scalp_scaffold');
    expect(
      Math.max(...scaffold.positions.filter((_, index) => index % 3 === 0))
    ).toBeGreaterThan(80);
  });

  it('exposes multimodal support and coordinate-origin metadata', async () => {
    const atlas = await parsePackaged();
    const coordinateSystem = atlas.metadata.raw.anatomicalCoordinateSystem as {
      name?: string;
      origin?: { coordinatesMillimetres?: number[]; caveat?: string };
    };
    expect(coordinateSystem.name).toBe('atlas-centered RAS millimetres');
    expect(coordinateSystem.origin?.coordinatesMillimetres).toEqual([0, 0, 0]);
    expect(coordinateSystem.origin?.caveat).toContain('not an MNI');
    const multimodal = atlas.metadata.raw.multimodal as Record<
      string,
      { supported?: boolean }
    >;
    for (const modality of ['eeg', 'meg', 'fmri', 'connectome', 'fnirs']) {
      expect(multimodal[modality]?.supported).toBe(true);
    }
  });

  it('shares concurrent network loads for the same brain asset URL', async () => {
    const [first, second] = await Promise.all([
      loadGlbBrainAtlas('brain', baseUrl),
      loadGlbBrainAtlas('brain', baseUrl),
    ]);
    expect(first).toBe(second);
    expect(modelRequests).toBe(1);
  });

  it('loads over HTTP', async () => {
    const atlas = await loadGlbBrainAtlas('brain', baseUrl);
    expect(atlas.metadata.id).toBe('brain');
    expect(atlas.structures).toHaveLength(283);
  });
});
