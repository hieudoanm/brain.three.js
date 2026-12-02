import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  fetchAsset,
  fetchManifest,
  fetchJson,
  f32View,
  i32View,
  u32View,
  type LutTable,
  type Manifest,
} from '../src/data/manifest';

const ASSETS = fileURLToPath(new URL('../assets', import.meta.url));

let server: Server;
let baseUrl: string;
let manifest: Manifest;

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
        'content-type':
          extname(file) === '.json'
            ? 'application/json'
            : 'application/octet-stream',
      });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}/`;
  manifest = await fetchManifest({ baseUrl });
});

afterAll(() => server.close());

describe('manifest integrity', () => {
  it('has provenance stamps', () => {
    expect(manifest.yabplot_version).toBeTruthy();
    expect(manifest.source_commit).toMatch(/^[0-9a-f]{40}$|^unknown$/);
  });

  it('aparc vertex map length matches nVertices', async () => {
    const buf = await fetchAsset(baseUrl, manifest.cortical.aparc!.vertexMap);
    expect(i32View(buf)).toHaveLength(manifest.cortical.aparc!.nVertices);
  });

  it('aparc LUT ids/names/colors are consistent', async () => {
    const lut = await fetchJson<LutTable>(
      baseUrl,
      manifest.cortical.aparc!.lut
    );
    expect(lut.names).toHaveLength(lut.maxId + 1);
    expect(lut.colors).toHaveLength(lut.names.length);
    for (const id of lut.ids) {
      expect(lut.names[id]).toBeTruthy();
      const [r, g, b] = lut.colors[id]!;
      for (const c of [r, g, b]) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(['L', 'R'] as const)(
    'midthickness %s buffers are sized correctly',
    async (hemi) => {
      const surf = manifest.bmeshes.midthickness![hemi];
      const pos = f32View(await fetchAsset(baseUrl, surf.positions));
      const faces = u32View(await fetchAsset(baseUrl, surf.faces));
      expect(pos).toHaveLength(surf.nVertices * 3);
      expect(faces).toHaveLength(surf.nFaces * 3);
      // closed genus-0 mesh: F = 2V - 4
      expect(surf.nFaces).toBe(2 * surf.nVertices - 4);
    }
  );

  it.each(['L', 'R'] as const)(
    'nomedialwall %s labels match vertex count',
    async (hemi) => {
      const lbl = manifest.labels.nomedialwall![hemi];
      const data = i32View(await fetchAsset(baseUrl, lbl.data));
      expect(data).toHaveLength(lbl.nVertices);
      expect(data).toHaveLength(manifest.bmeshes.midthickness![hemi].nVertices);
    }
  );
});
