import { describe, expect, it } from 'vitest';
import { GALLERY_PLOTS, findGalleryEntry } from '../demo-plots';

describe('demo-plots gallery', () => {
  it('has unique stable ids and required fields', () => {
    const ids = GALLERY_PLOTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const plot of GALLERY_PLOTS) {
      expect(plot.kind).toBe('cortical');
      expect(plot.options?.atlas).toBe('brainthree20');
      expect(plot.title.length).toBeGreaterThan(0);
      expect(plot.blurb.length).toBeGreaterThan(0);
      expect(plot.call.length).toBeGreaterThan(0);
      expect(plot.tags.length).toBeGreaterThan(0);
    }
  });

  it('findGalleryEntry resolves by id and misses unknowns', () => {
    const first = GALLERY_PLOTS[0];
    expect(findGalleryEntry(first.id)?.id).toBe(first.id);
    expect(findGalleryEntry('nope')).toBeUndefined();
  });
});
