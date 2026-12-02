import {
  type AssetSource,
  type LutTable,
  assetBase,
  fetchJson,
  fetchManifest,
} from './manifest';

export type ResourceCategory =
  'cortical' | 'subcortical' | 'tracts' | 'bmesh' | 'label' | 'colormaps';

/**
 * Mirrors yabplot.data.get_available_resources.
 *
 * With no category, returns a map of category -> sorted resource names
 * (as stored in the converted manifest). With a category, returns the
 * sorted list of names for that category.
 */
export async function getAvailableResources(
  category?: ResourceCategory | null,
  source: AssetSource = {}
): Promise<Record<string, string[]> | string[]> {
  const manifest = await fetchManifest(source);

  const all: Record<string, string[]> = {
    cortical: Object.keys(manifest.cortical).sort(),
    subcortical: Object.keys(manifest.subcortical ?? {}).sort(),
    tracts: Object.keys(manifest.tracts ?? {}).sort(),
    bmesh: Object.keys(manifest.bmeshes).sort(),
    label: Object.keys(manifest.labels).sort(),
    colormaps: Object.keys(manifest.colormaps.table).sort(),
  };
  if (category) return all[category] ?? [];
  return all;
}

/**
 * Mirrors yabplot.data.get_atlas_regions.
 *
 * Returns region names in the order used for array data. For cortical
 * atlases the manifest stores the region list directly; other atlas
 * types are added as their converters land (M6+).
 */
export async function getAtlasRegions(
  atlas: string,
  category: 'cortical' | 'subcortical' | 'tracts' | 'bmesh' | 'label',
  source: AssetSource = {}
): Promise<string[]> {
  const manifest = await fetchManifest(source);

  if (category === 'cortical') {
    const entry = manifest.cortical[atlas];
    if (!entry) {
      throw new Error(
        `brain.three.js: unknown cortical atlas "${atlas}". ` +
          `Available: ${Object.keys(manifest.cortical).join(', ')}`
      );
    }
    return [...entry.regions];
  }

  if (category === 'bmesh' || category === 'label') {
    const table = category === 'bmesh' ? manifest.bmeshes : manifest.labels;
    if (!table[atlas]) {
      throw new Error(
        `brain.three.js: unknown ${category} resource "${atlas}". ` +
          `Available: ${Object.keys(table).join(', ')}`
      );
    }
    // surface resources have no region list
    return ['L', 'R'];
  }

  const table =
    category === 'subcortical'
      ? manifest.subcortical
      : category === 'tracts'
        ? manifest.tracts
        : undefined;
  if (!table) {
    throw new Error(
      `brain.three.js: atlas category "${category}" is not yet supported by this build`
    );
  }
  const entry = table[atlas];
  if (!entry) {
    throw new Error(
      `brain.three.js: unknown ${category} atlas "${atlas}". ` +
        `Available: ${Object.keys(table).join(', ')}`
    );
  }
  return [...entry.regions];
}

/** Fetch and parse a LUT table (names/colors are dense lists indexed by label id). */
export async function fetchLut(
  lutPath: string,
  source: AssetSource = {}
): Promise<LutTable> {
  return fetchJson<LutTable>(assetBase(source), lutPath);
}
