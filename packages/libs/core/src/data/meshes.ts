import {
  assetBase,
  fetchAsset,
  fetchManifest,
  f32View,
  u32View,
  type AssetSource,
  type BinarySurface,
  type Manifest,
  type TractAtlas,
} from './manifest';

export interface SurfaceData {
  positions: Float32Array;
  faces: Uint32Array;
  nVertices: number;
}

/** Fetch one converted surface (positions f32 + faces u32). */
export async function loadSurface(
  entry: BinarySurface,
  base: string
): Promise<SurfaceData> {
  const [posBuf, faceBuf] = await Promise.all([
    fetchAsset(base, entry.positions),
    fetchAsset(base, entry.faces),
  ]);
  return {
    positions: f32View(posBuf),
    faces: u32View(faceBuf),
    nVertices: entry.nVertices,
  };
}

export interface SubcorticalData {
  regions: string[];
  /** region name -> surface */
  meshes: Record<string, SurfaceData>;
}

/** Load a converted subcortical atlas (e.g. 'aseg', 'musus100'). */
export async function loadSubcorticalAtlas(
  name: string,
  source: AssetSource = {}
): Promise<SubcorticalData> {
  const manifest = await fetchManifest(source);
  const base = assetBase(source);
  const atlas = manifest.subcortical?.[name];
  if (!atlas) {
    throw new Error(
      `brain.three.js: unknown subcortical atlas "${name}". ` +
        `Available: ${Object.keys(manifest.subcortical ?? {}).join(', ')}`
    );
  }
  const meshes: Record<string, SurfaceData> = {};
  await Promise.all(
    Object.entries(atlas.meshes).map(async ([region, entry]) => {
      meshes[region] = await loadSurface(entry, base);
    })
  );
  return { regions: [...atlas.regions], meshes };
}

export { type Manifest };

export interface TractData {
  points: Float32Array;
  offsets: Uint32Array;
  tangents: Float32Array;
  nStreamlines: number;
  nPoints: number;
}

export interface TractAtlasData {
  regions: string[];
  tracts: Record<string, TractData>;
}

/** Load a converted tract atlas (e.g. 'xtract_tiny'). */
export async function loadTractAtlas(
  name: string,
  source: AssetSource = {}
): Promise<TractAtlasData> {
  const manifest = await fetchManifest(source);
  const base = assetBase(source);
  const atlas = manifest.tracts?.[name];
  if (!atlas) {
    throw new Error(
      `brain.three.js: unknown tract atlas "${name}". ` +
        `Available: ${Object.keys(manifest.tracts ?? {}).join(', ')}`
    );
  }
  const tracts: Record<string, TractData> = {};
  await Promise.all(
    Object.entries(atlas.tracts).map(async ([region, entry]) => {
      const [p, o, t] = await Promise.all([
        fetchAsset(base, entry.points),
        fetchAsset(base, entry.offsets),
        fetchAsset(base, entry.tangents),
      ]);
      tracts[region] = {
        points: f32View(p),
        offsets: u32View(o),
        tangents: f32View(t),
        nStreamlines: entry.nStreamlines,
        nPoints: entry.nPoints,
      };
    })
  );
  return { regions: [...atlas.regions], tracts };
}
