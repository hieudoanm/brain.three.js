/** Manifest produced by tools/convert/convert.py. */

export interface BinarySurface {
  positions: string;
  faces: string;
  nVertices: number;
  nFaces: number;
}

export interface HemisphereEntry<T> {
  L: T;
  R: T;
  source: string;
  registry_key: string;
  registry_sha256: string;
  hash_verified: boolean;
}

export interface CorticalAtlas extends HemisphereEntry<BinarySurface> {
  vertexMap: string;
  lut: string;
  nVertices: number;
  regions: string[];
}

export interface LutTable {
  /** Dense list indexed by label id; index 0 is typically "Unknown". */
  names: string[];
  /** Dense list indexed by label id; RGB floats in [0, 1]. */
  colors: [number, number, number][];
  ids: number[];
  maxId: number;
}

export interface ColormapEntry {
  source: string;
  file: string;
}

export interface SubcorticalAtlas {
  /** region name -> per-region surface mesh */
  meshes: Record<string, BinarySurface>;
  /** region order (matches get_atlas_regions) */
  regions: string[];
  source: string;
  registry_key: string;
  registry_sha256: string;
  hash_verified: boolean;
}

export interface TractStreamlines {
  points: string;
  offsets: string;
  tangents: string;
  nStreamlines: number;
  nPoints: number;
}

export interface TractAtlas {
  tracts: Record<string, TractStreamlines>;
  regions: string[];
  source: string;
  registry_key: string;
  registry_sha256: string;
  hash_verified: boolean;
  /** false = bins live in the sibling assets-extra/ dir (not in the npm package) */
  bundled?: boolean;
}

export interface Manifest {
  version: number;
  generator: string;
  yabplot_version: string;
  source_commit: string;
  registry_sha256_of_file: string;
  categories: Record<string, string[]>;
  cortical: Record<string, CorticalAtlas>;
  bmeshes: Record<string, HemisphereEntry<BinarySurface>>;
  labels: Record<string, HemisphereEntry<{ data: string; nVertices: number }>>;
  subcortical?: Record<string, SubcorticalAtlas>;
  tracts?: Record<string, TractAtlas>;
  colormaps: {
    count: number;
    table: Record<string, ColormapEntry>;
  };
}

export interface AssetSource {
  /** Base URL the manifest's relative `bin/...` paths resolve against.
   *  Defaults to the bundled `assets/` directory next to dist/. */
  baseUrl?: string;
  /** Provide a pre-loaded manifest (e.g. for a custom converted atlas). */
  manifest?: Manifest;
}

/** Default asset base: <package>/assets/ relative to this module's dist output. */
export function defaultAssetBase(): string {
  // Resolve the bundled assets directory relative to this module without
  // passing a relative string to `new URL` next to `import.meta.url` —
  // bundlers (e.g. Next.js turbopack) otherwise try to resolve that relative
  // path as a module import and fail at build time.
  const url = new URL(import.meta.url);
  const parts = url.pathname.split('/');
  parts.pop(); // drop the module filename
  parts.push('..', 'assets');
  url.pathname = parts.join('/');
  return url.href;
}

/** Default worker base: the `assets/` dir inside dist/, next to the bundle. */
export function defaultWorkerBase(): string {
  const url = new URL(import.meta.url);
  const parts = url.pathname.split('/');
  parts.pop(); // drop the module filename
  parts.push('assets');
  url.pathname = parts.join('/');
  return url.href;
}

/**
 * Resolve a built worker chunk URL to a fetchable URL. Vite emits worker
 * URLs as base-prefixed absolute paths ('/assets/<name>-<hash>.js') which
 * break under a deployment basePath, so the file name is resolved against
 * the configured asset base instead — worker chunks must be served
 * alongside the data assets. In dev, Vite serves the worker entry directly
 * (the URL carries a query string) and is used as-is.
 */
export function resolveWorkerUrl(
  emittedUrl: string,
  source: AssetSource = {}
): string {
  if (emittedUrl.includes('?')) return emittedUrl;
  const file = emittedUrl.slice(emittedUrl.lastIndexOf('/') + 1);
  const base = source.baseUrl ?? resolvedBase ?? defaultWorkerBase();
  return resolveAssetUrl(base, file);
}

export function assetBase(source: AssetSource = {}): string {
  return source.baseUrl ?? resolvedBase ?? defaultAssetBase();
}

let cachedManifest: Manifest | null = null;
let cachedBase: string | null = null;
let resolvedBase: string | null = null;

export function resolveAssetUrl(base: string, path: string): string {
  const abs =
    typeof location !== 'undefined' && base.startsWith('/')
      ? `${location.origin}${base}`
      : base;
  return new URL(path, abs.endsWith('/') ? abs : `${abs}/`).href;
}

export async function fetchManifest(
  source: AssetSource = {}
): Promise<Manifest> {
  if (source.manifest) return source.manifest;
  const base = source.baseUrl ?? defaultAssetBase();
  if (cachedManifest && cachedBase === base) return cachedManifest;
  // In dev (vite publicDir) assets live at the site root; try the
  // configured base first, then fall back to '/'.
  const candidates = base === '/' ? [base] : [base, '/'];
  let manifest: Manifest | null = null;
  let lastStatus = 0;
  for (const candidate of candidates) {
    const res = await fetch(resolveAssetUrl(candidate, 'manifest.json'));
    if (res.ok) {
      manifest = (await res.json()) as Manifest;
      cachedBase = candidate;
      resolvedBase = candidate;
      break;
    }
    lastStatus = res.status;
  }
  if (!manifest) {
    throw new Error(
      `brain.three.js: failed to load manifest from ${base} (last status ${lastStatus}). ` +
        `Pass { assets: { baseUrl } } or serve the assets/ directory.`
    );
  }
  cachedManifest = manifest;
  return manifest;
}

/** Fetch a binary asset as an ArrayBuffer. */
export async function fetchAsset(
  base: string,
  path: string
): Promise<ArrayBuffer> {
  const res = await fetch(resolveAssetUrl(base, path));
  if (!res.ok) {
    const hint = path.startsWith('../assets-extra/')
      ? ' This atlas is not bundled in the npm package — run `node scripts/fetch-assets.mjs` ' +
        'in the repo, or host the assets-extra/ directory next to assets/ and pass a matching baseUrl.'
      : '';
    throw new Error(
      `brain.three.js: failed to load asset ${path} (${res.status}).${hint}`
    );
  }
  return res.arrayBuffer();
}

export async function fetchJson<T>(base: string, path: string): Promise<T> {
  const res = await fetch(resolveAssetUrl(base, path));
  if (!res.ok) {
    throw new Error(`brain.three.js: failed to load ${path} (${res.status})`);
  }
  return (await res.json()) as T;
}

export function f32View(buffer: ArrayBuffer): Float32Array {
  return new Float32Array(buffer);
}

export function u32View(buffer: ArrayBuffer): Uint32Array {
  return new Uint32Array(buffer);
}

export function i32View(buffer: ArrayBuffer): Int32Array {
  return new Int32Array(buffer);
}
