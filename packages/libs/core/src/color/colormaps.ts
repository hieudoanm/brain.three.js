import {
  assetBase,
  fetchAsset,
  fetchManifest,
  type AssetSource,
} from '../data/manifest';

export interface ColormapTable {
  /** 256 entries × RGBA float32, row-major */
  rgba: Float32Array;
  name: string;
  source: string;
}

const cache = new Map<string, Promise<ColormapTable>>();

/**
 * Load a 256-entry colormap exported by tools/convert.
 * Accepts 'coolwarm', 'cmocean.algae', 'cmocean__algae', etc.
 */
export async function loadColormap(
  name: string,
  source: AssetSource = {}
): Promise<ColormapTable> {
  const manifest = await fetchManifest(source);
  const key = `${assetBase(source)}|${name}`;
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      const table = manifest.colormaps.table;
      const candidates = [
        name,
        `cmocean.${name}`,
        name.replace(/^cmocean\./, ''),
        `cmo.${name.replace(/^cmocean\./, '')}`,
        name.replace(/^cmo\./, ''),
      ];
      const entry = candidates
        .map((c) => table[c])
        .find((e) => e !== undefined);
      if (!entry) {
        throw new Error(
          `brain.three.js: unknown colormap "${name}". ` +
            `Available: ${Object.keys(manifest.colormaps.table).slice(0, 20).join(', ')}…`
        );
      }
      const buf = await fetchAsset(assetBase(source), entry.file);
      const rgba = new Float32Array(buf);
      if (rgba.length !== 256 * 4) {
        throw new Error(
          `brain.three.js: colormap "${name}" has ${rgba.length / 4} entries, expected 256`
        );
      }
      return { rgba, name, source: entry.source };
    })();
    cache.set(key, p);
  }
  return p;
}

/** Sample a colormap table at t in [0,1] with linear interpolation. */
export function sampleColormap(
  table: ColormapTable,
  t: number,
  out: Float32Array,
  off: number
): void {
  const x = Math.min(Math.max(t, 0), 1) * 255;
  const i0 = Math.floor(x);
  const i1 = Math.min(i0 + 1, 255);
  const f = x - i0;
  const a = i0 * 4;
  const b = i1 * 4;
  for (let c = 0; c < 4; c++) {
    out[off + c] = table.rgba[a + c]! * (1 - f) + table.rgba[b + c]! * f;
  }
}
