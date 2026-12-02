import { describe, expect, it } from 'vitest';
import { parseNifti } from '@brain.three.js/core';
import { syntheticNifti } from '../synthetic-nifti';

describe('syntheticNifti', () => {
  it('produces a parseable MNI-aligned volume with blobs', async () => {
    const vol = await parseNifti(await syntheticNifti());
    expect(vol.shape).toEqual([64, 80, 72]);
    expect(vol.data.length).toBe(64 * 80 * 72);
    // affine maps voxel (0,0,0) to MNI (-96,-120,-108)
    expect(vol.affine[3]).toBe(-96);
    expect(vol.affine[7]).toBe(-120);
    expect(vol.affine[11]).toBe(-108);
    expect(vol.affine[0]).toBe(3);
    // nonzero activation present, both signs
    let pos = 0;
    let neg = 0;
    let max = 0;
    for (const v of vol.data) {
      if (v > 0.5) pos++;
      if (v < -0.5) neg++;
      max = Math.max(max, Math.abs(v));
    }
    expect(pos).toBeGreaterThan(100);
    expect(neg).toBeGreaterThan(100);
    expect(max).toBeGreaterThan(1);
  });
});
