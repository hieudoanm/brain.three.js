import { describe, expect, it, vi } from 'vitest';

vi.mock('@brain.three.js/core', () => ({
  getAtlasRegions: async (_atlas: string, _kind: string) =>
    Array.from({ length: 8 }, (_, i) => `region_${i}`),
  loadBmeshSurfaces: async () => ({
    L: { positions: new Float32Array(9), faces: new Uint32Array(3) },
    R: { positions: new Float32Array(9), faces: new Uint32Array(3) },
  }),
  projectVol2Surf: async () => ({
    lh: new Float32Array(3),
    rh: new Float32Array(3),
  }),
}));

import { GALLERY_PLOTS, findGalleryEntry } from '../demo-plots';

describe('demo-plots gallery', () => {
  it('has unique stable ids and required fields', () => {
    const ids = GALLERY_PLOTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const plot of GALLERY_PLOTS) {
      expect(plot.title.length).toBeGreaterThan(0);
      expect(plot.blurb.length).toBeGreaterThan(0);
      expect(plot.call.length).toBeGreaterThan(0);
      expect(plot.tags.length).toBeGreaterThan(0);
    }
  });

  it('runs every prepare builder against the mocked core', async () => {
    for (const plot of GALLERY_PLOTS) {
      if (!plot.prepare) continue;
      const opts = await plot.prepare();
      expect(typeof opts).toBe('object');
    }
  });

  it('findGalleryEntry resolves by id and misses unknowns', () => {
    const first = GALLERY_PLOTS[0];
    expect(findGalleryEntry(first.id)?.id).toBe(first.id);
    expect(findGalleryEntry('nope')).toBeUndefined();
  });
});
