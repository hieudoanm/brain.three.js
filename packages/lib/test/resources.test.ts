import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAvailableResources, getAtlasRegions } from '../src/data/resources';

const ASSETS = fileURLToPath(new URL('../assets', import.meta.url));

const MIME: Record<string, string> = {
  '.json': 'application/json',
  '.f32': 'application/octet-stream',
  '.u32': 'application/octet-stream',
  '.i32': 'application/octet-stream',
};

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const path = normalize(
      decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    );
    const file = join(ASSETS, path);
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
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}/`;
});

afterAll(() => server.close());

describe('getAvailableResources', () => {
  it('returns all categories when no category given', async () => {
    const res = (await getAvailableResources(null, { baseUrl })) as Record<
      string,
      string[]
    >;
    expect(res.cortical).toContain('aparc');
    expect(res.bmesh).toContain('midthickness');
    expect(res.label).toContain('nomedialwall');
    expect(res.colormaps.length).toBeGreaterThan(400);
  });

  it('returns a sorted list for a single category', async () => {
    const cortical = (await getAvailableResources('cortical', {
      baseUrl,
    })) as string[];
    expect(cortical).toEqual([...cortical].sort());
    expect(cortical).toContain('aparc');
    expect(cortical).toContain('schaefer1000');
  });
});

describe('getAtlasRegions', () => {
  it('returns aparc region names in atlas order', async () => {
    const regions = await getAtlasRegions('aparc', 'cortical', { baseUrl });
    expect(regions).toHaveLength(70);
    expect(regions[0]).toBe('L_bankssts');
    expect(regions).toContain('R_temporalpole');
    // no "Unknown" placeholder
    expect(regions).not.toContain('Unknown');
  });

  it('throws a clear error for unknown atlases', async () => {
    await expect(
      getAtlasRegions('nope', 'cortical', { baseUrl })
    ).rejects.toThrow(/unknown cortical atlas/);
  });
});
