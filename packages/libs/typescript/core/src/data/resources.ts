import { assetBase, type AssetSource } from './assets';
import { availableColormaps } from '../color/colormaps';
import {
  GLB_CORTICAL_ATLAS_NAMES,
  isGlbCorticalAtlas,
  loadGlbCorticalAtlas,
  type LutTable,
} from './glb';

export type ResourceCategory = 'cortical' | 'colormaps';

/** List independent resources understood by this build. */
export async function getAvailableResources(
  category?: ResourceCategory | null,
  _source: AssetSource = {}
): Promise<Record<string, string[]> | string[]> {
  const all: Record<string, string[]> = {
    cortical: [...GLB_CORTICAL_ATLAS_NAMES].sort(),
    colormaps: [...availableColormaps()].sort(),
  };
  if (category) return all[category] ?? [];
  return all;
}

/** Return region names in atlas array-data order. */
export async function getAtlasRegions(
  atlas: string,
  category: 'cortical' = 'cortical',
  source: AssetSource = {}
): Promise<string[]> {
  if (category !== 'cortical' || !isGlbCorticalAtlas(atlas)) {
    throw new Error(
      `brain.three.js: unknown cortical atlas "${atlas}". ` +
        `Available: ${GLB_CORTICAL_ATLAS_NAMES.join(', ')}`
    );
  }
  const glb = await loadGlbCorticalAtlas(atlas, assetBase(source));
  return [...glb.regions];
}

/** Fetch the embedded LUT for a GLB cortical atlas. */
export async function fetchLut(
  atlas = 'brainthree20',
  source: AssetSource = {}
): Promise<LutTable> {
  const glb = await loadGlbCorticalAtlas(atlas, assetBase(source));
  return glb.lut;
}
