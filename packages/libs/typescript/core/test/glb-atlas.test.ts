import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadGlbCorticalAtlas, parseGlbCorticalAtlas } from '../src/data/glb';
import { getAtlasRegions, getAvailableResources } from '../src/data/resources';

const ASSETS = fileURLToPath(new URL('../assets', import.meta.url));
const SOURCE_MODELS = fileURLToPath(
  new URL('../../../../models/atlases', import.meta.url)
);
const GLB = join(ASSETS, 'models', 'brainthree20.glb');

const MIME: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
  '.f32': 'application/octet-stream',
  '.u32': 'application/octet-stream',
  '.i32': 'application/octet-stream',
};

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const pathname = normalize(
      decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    ).replace(/^[/\\]+/, '');
    const root = ASSETS;
    const file = join(root, pathname);
    if (!file.startsWith(root)) {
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
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}/`;
});

afterAll(() => server.close());

describe('brainthree20 GLB atlas', () => {
  it('keeps the packaged GLB in sync with packages/models', async () => {
    const shared = await readFile(join(SOURCE_MODELS, 'brainthree20.glb'));
    const packaged = await readFile(GLB);
    expect(packaged.equals(shared)).toBe(true);
  });

  it('parses embedded hemispheres, labels, LUT, and metadata', async () => {
    const bytes = await readFile(GLB);
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const atlas = parseGlbCorticalAtlas(buffer);

    expect(atlas.metadata.id).toBe('brainthree20');
    expect(atlas.metadata.version).toBe('0.0.1');
    expect(atlas.regions).toHaveLength(20);
    expect(atlas.regions[0]).toBe('L_frontal_pole');
    expect(atlas.surfaces.L.nVertices).toBe(10242);
    expect(atlas.surfaces.R.nVertices).toBe(10242);
    expect(atlas.labels).toHaveLength(20484);
    expect(atlas.lut.names[0]).toBe('Unknown');
    expect(atlas.lut.names).toHaveLength(21);
    expect(atlas.lut.colors).toHaveLength(21);
    expect(Math.min(...atlas.labels)).toBe(1);
    expect(Math.max(...atlas.labels)).toBe(20);

    const xs = atlas.surfaces.L.positions.filter((_, i) => i % 3 === 0);
    expect(Math.min(...xs)).toBeLessThan(-50);
    expect(Math.max(...xs)).toBeLessThan(0);
  });

  it('loads over HTTP as a cortical resource', async () => {
    const atlas = await loadGlbCorticalAtlas('brainthree20', baseUrl);
    expect(atlas.metadata.id).toBe('brainthree20');

    const regions = await getAtlasRegions('brainthree20', 'cortical', {
      baseUrl,
    });
    expect(regions).toHaveLength(20);
    expect(regions).toContain('R_inferior_temporal');

    const cortical = (await getAvailableResources('cortical', {
      baseUrl,
    })) as string[];
    expect(cortical).toEqual(['brainthree20']);

    const colormaps = (await getAvailableResources('colormaps', {
      baseUrl,
    })) as string[];
    expect(colormaps).toContain('coolwarm');
    expect(colormaps).not.toContain('aparc');
  });
});
