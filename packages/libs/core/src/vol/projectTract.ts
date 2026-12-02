import { loadTractAtlas, type TractData } from '../data/meshes';
import type { AssetSource } from '../data/manifest';
import type { Interpolation } from './sample';
import { sampleVolumeAtPoints, type NiftiSource } from './project';

export interface ProjectVol2TractOptions {
  interpolation?: Interpolation;
  assets?: AssetSource;
}

/**
 * Port of project_vol2tract: sample a NIfTI volume at every point of a
 * tractogram. Accepts a loaded `TractData` (e.g. from `loadTractAtlas`), any
 * object with a flat xyz `points: Float32Array`, or the raw points array.
 * Returns one Float32Array aligned with the tract points — pass it to
 * `plotTracts` as per-point data.
 *
 * Note: unlike Python (which reads `.trk`/`.tck` files directly), the web
 * library consumes already-converted tract assets.
 */
export async function projectVol2Tract(
  nii: NiftiSource,
  tract: TractData | { points: Float32Array } | Float32Array,
  options: ProjectVol2TractOptions = {}
): Promise<Float32Array> {
  const interpolation = options.interpolation ?? 'linear';
  if (interpolation !== 'linear' && interpolation !== 'nearest') {
    throw new Error(
      "brain.three.js: interpolation must be 'linear' or 'nearest'"
    );
  }
  const points = tract instanceof Float32Array ? tract : tract.points;
  const { data } = await sampleVolumeAtPoints(
    nii,
    points,
    interpolation,
    options.assets ?? {}
  );
  return data;
}

export type ProjectVol2TractAtlasOptions = ProjectVol2TractOptions;

/**
 * Port of project_vol2tract_atlas: sample a NIfTI volume across every tract
 * of a standard atlas (default 'xtract_tiny') and return a name -> values
 * dictionary ready to pass to `plotTracts` as `data`.
 */
export async function projectVol2TractAtlas(
  nii: NiftiSource,
  atlas = 'xtract_tiny',
  options: ProjectVol2TractAtlasOptions = {}
): Promise<Record<string, Float32Array>> {
  const data = await loadTractAtlas(atlas, options.assets ?? {});
  const out: Record<string, Float32Array> = {};
  for (const name of data.regions) {
    const tract = data.tracts[name];
    if (!tract) continue;
    out[name] = await projectVol2Tract(nii, tract, {
      interpolation: options.interpolation ?? 'linear',
      assets: options.assets ?? {},
    });
  }
  return out;
}
