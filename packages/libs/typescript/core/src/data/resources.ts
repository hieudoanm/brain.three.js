import { assetBase, type AssetSource } from './assets';
import { availableColormaps } from '../color/colormaps';
import {
  GLB_BRAIN_ATLAS_NAMES,
  isGlbBrainAtlas,
  loadGlbBrainAtlas,
  type LutTable,
} from './glb';

export type ResourceCategory = 'brain' | 'colormaps';

/** List independent resources understood by this build. */
export async function getAvailableResources(
  category?: ResourceCategory | null,
  _source: AssetSource = {}
): Promise<Record<string, string[]> | string[]> {
  const all: Record<string, string[]> = {
    brain: [...GLB_BRAIN_ATLAS_NAMES].sort(),
    colormaps: [...availableColormaps()].sort(),
  };
  if (category) return all[category] ?? [];
  return all;
}

/** Return anatomical region names in metadata array order. */
export async function getAtlasRegions(
  atlas: string,
  category: 'brain' = 'brain',
  source: AssetSource = {}
): Promise<string[]> {
  if (category !== 'brain' || !isGlbBrainAtlas(atlas)) {
    throw new Error(
      `brain.three.js: unknown brain atlas "${atlas}". ` +
        `Available: ${GLB_BRAIN_ATLAS_NAMES.join(', ')}`
    );
  }
  const glb = await loadGlbBrainAtlas(atlas, assetBase(source));
  return [...glb.regionNames];
}

/** Fetch the embedded LUT for the consolidated brain atlas. */
export async function fetchLut(
  atlas = 'brain',
  source: AssetSource = {}
): Promise<LutTable> {
  const glb = await loadGlbBrainAtlas(atlas, assetBase(source));
  return glb.lut;
}
