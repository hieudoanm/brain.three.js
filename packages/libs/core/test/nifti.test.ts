import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseNifti, invertAffine, worldToVoxel } from '../src/vol/nifti';
import { sampleVolume } from '../src/vol/sample';

const FX = resolve(__dirname, 'fixtures');

describe('nifti', () => {
  it('parses synth.nii.gz (shape, scaling, affine)', async () => {
    const bytes = new Uint8Array(readFileSync(resolve(FX, 'synth.nii.gz')));
    const vol = await parseNifti(bytes);
    expect(vol.shape).toEqual([12, 10, 8]);
    expect(vol.sclSlope).toBeCloseTo(0.5, 5);
    expect(vol.sclInter).toBeCloseTo(1.25, 5);
    // affine ~ the sform we wrote (row-major)
    expect(vol.affine[0]).toBeCloseTo(2.0, 4);
    expect(vol.affine[5]).toBeCloseTo(1.9, 4);
    expect(vol.affine[3]).toBeCloseTo(-70, 4);
    expect(vol.affine[7]).toBeCloseTo(-50, 4);
    expect(vol.affine[11]).toBeCloseTo(-30, 4);
    expect(vol.data.length).toBe(12 * 10 * 8);
  });

  it('trilinear + nearest sampling matches scipy fixtures', async () => {
    const bytes = new Uint8Array(readFileSync(resolve(FX, 'synth.nii.gz')));
    const vol = await parseNifti(bytes);
    const fx = JSON.parse(
      readFileSync(resolve(FX, 'nifti_sample.json'), 'utf8')
    );
    const world = new Float32Array((fx.world as number[][]).flat());
    const inv = invertAffine(vol.affine);
    const vox = worldToVoxel(world, inv);
    // voxel coords should match the fixture (computed by nibabel inv affine)
    const fxVox = fx.vox as number[][]; // [coord][point]
    const nPts = fx.world.length;
    for (let p = 0; p < nPts; p++) {
      for (let c = 0; c < 3; c++) {
        expect(vox[p * 3 + c]!).toBeCloseTo(fxVox[c]![p]!, 3);
      }
    }
    const lin = sampleVolume(vol, vox, 'linear');
    const near = sampleVolume(vol, vox, 'nearest');
    for (let i = 0; i < lin.length; i++) {
      expect(lin[i]!).toBeCloseTo(fx.linear[i]!, 4);
      expect(near[i]!).toBeCloseTo(fx.nearest[i]!, 4);
    }
  });
});
