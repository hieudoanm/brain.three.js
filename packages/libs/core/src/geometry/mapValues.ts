/**
 * Data mapping, ported from yabplot/mesh.py::map_values_to_surface and
 * yabplot/utils.py::prep_data.
 */

export type RegionData = Record<string, number> | ArrayLike<number>;

/**
 * Map per-region data onto per-vertex values.
 *
 * @param data        dict keyed by region name, or array in atlas (lut_ids) order
 * @param targetLabels per-vertex label ids (Int32Array)
 * @param lutIds      valid label ids from the LUT
 * @param lutNames    dense name list indexed by label id
 * @returns Float64Array of per-vertex values with NaN for unmapped regions
 */
export function mapValuesToSurface(
  data: RegionData | null | undefined,
  targetLabels: Int32Array,
  lutIds: Int32Array | number[],
  lutNames: string[]
): Float64Array {
  const validIds: number[] = [];
  const validNames: string[] = [];
  for (const rid of lutIds) {
    if (rid < lutNames.length) {
      validIds.push(rid);
      validNames.push(lutNames[rid]!);
    }
  }
  const nRegions = validIds.length;

  // atlas visualization without data: vertex colour comes from the labels
  if (data == null) {
    const out = new Float64Array(targetLabels.length);
    for (let i = 0; i < out.length; i++) out[i] = targetLabels[i]!;
    return out;
  }

  let maxLabel = 0;
  for (let i = 0; i < targetLabels.length; i++) {
    if (targetLabels[i]! > maxLabel) maxLabel = targetLabels[i]!;
  }
  let maxLut = 0;
  for (const id of lutIds) if (id > maxLut) maxLut = id;
  const maxId = Math.max(maxLabel, maxLut);

  const lookup = new Float64Array(maxId + 1).fill(NaN);
  const sourceValues = new Float64Array(nRegions).fill(NaN);

  if (Array.isArray(data) || ArrayBuffer.isView(data)) {
    const arr = Array.from(data as ArrayLike<number>);
    if (arr.length !== nRegions) {
      throw new Error(
        `Data length mismatch! The atlas LUT defines ${nRegions} regions, ` +
          `but input data has ${arr.length}.\n` +
          `Expected order starts with: ${validNames.slice(0, 3).join(', ')}...\n` +
          `Solution: Use a dictionary for partial data, or check getAtlasRegions.`
      );
    }
    for (let i = 0; i < nRegions; i++) sourceValues[i] = arr[i]!;
  } else {
    for (let i = 0; i < nRegions; i++) {
      const name = validNames[i]!;
      const v = (data as Record<string, number>)[name];
      if (v !== undefined) sourceValues[i] = v;
    }
  }

  for (let i = 0; i < nRegions; i++) lookup[validIds[i]!] = sourceValues[i]!;

  const out = new Float64Array(targetLabels.length);
  for (let i = 0; i < out.length; i++) {
    const lab = targetLabels[i]!;
    out[i] = lab >= 0 && lab <= maxId ? lookup[lab]! : NaN;
  }
  return out;
}

const NaN = Number.NaN;

/**
 * prep_data equivalent for the browser: accepts a dict, an array in atlas
 * order, or null. Arrays must match the region list exactly.
 */
export function prepData(
  data: RegionData | null | undefined,
  regions: string[]
): Record<string, number> | null {
  if (data == null) return null;
  if (Array.isArray(data) || ArrayBuffer.isView(data)) {
    const arr = Array.from(data as ArrayLike<number>);
    if (arr.length !== regions.length) {
      throw new Error(
        `Data length mismatch! Atlas has ${regions.length} regions, ` +
          `but input data has ${arr.length}. ` +
          `For partial data, use a dictionary keyed by region name. ` +
          `Use getAtlasRegions to see the expected order.`
      );
    }
    const out: Record<string, number> = {};
    for (let i = 0; i < regions.length; i++) out[regions[i]!] = arr[i]!;
    return out;
  }
  return data as Record<string, number>;
}
