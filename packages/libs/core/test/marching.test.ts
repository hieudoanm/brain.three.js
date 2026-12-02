import { describe, it, expect } from 'vitest';
import {
  extractVoxelShells,
  percentile,
  gaussianBlur3D,
} from '../src/vol/marching';

const affine = Float64Array.from([
  2, 0, 0, -10, 0, 2, 0, -10, 0, 0, 2, -10, 0, 0, 0, 1,
]);

describe('percentile (numpy linear)', () => {
  it('matches numpy', () => {
    const s = Float64Array.from([0, 1, 2, 3, 4]);
    expect(percentile(s, 50)).toBeCloseTo(2);
    expect(percentile(s, 1)).toBeCloseTo(0.04);
    expect(percentile(s, 99)).toBeCloseTo(3.96);
    expect(percentile(s, 0)).toBeCloseTo(0);
    expect(percentile(s, 100)).toBeCloseTo(4);
  });
});

describe('gaussianBlur3D', () => {
  it('preserves constant field and smooths a step', () => {
    const nx = 9,
      ny = 9,
      nz = 9;
    const d = new Float32Array(nx * ny * nz).fill(1);
    const out = gaussianBlur3D(d, nx, ny, nz, 1);
    for (let i = 0; i < out.length; i++) expect(out[i]).toBeCloseTo(1, 5);

    // impulse at center should spread
    const imp = new Float32Array(nx * ny * nz);
    imp[4 + nx * 4 + nx * ny * 4] = 10;
    const b = gaussianBlur3D(imp, nx, ny, nz, 1);
    const c = 4 + nx * 4 + nx * ny * 4;
    expect(b[c]).toBeGreaterThan(b[c + 1]!);
    expect(b[c + 1]!).toBeGreaterThan(0);
  });
});

describe('extractVoxelShells', () => {
  it('extracts nested shells from a spherical blob', () => {
    const nx = 24,
      ny = 24,
      nz = 24;
    const data = new Float32Array(nx * ny * nz);
    const cx = 12,
      cy = 12,
      cz = 12;
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const r2 = (i - cx) ** 2 + (j - cy) ** 2 + (k - cz) ** 2;
          data[i + nx * j + nx * ny * k] = Math.exp(-r2 / 18) * 5;
        }
    const out = extractVoxelShells(
      { data, shape: [nx, ny, nz], affine },
      { threshold: '50%', nLevels: 6 }
    );
    expect(out.shells.length).toBeGreaterThan(0);
    // sorted by |level| ascending
    for (let i = 1; i < out.shells.length; i++) {
      expect(Math.abs(out.shells[i]!.level)).toBeGreaterThanOrEqual(
        Math.abs(out.shells[i - 1]!.level)
      );
    }
    // every shell has valid indices and world-space positions near center
    for (const s of out.shells) {
      expect(s.indices.length % 3).toBe(0);
      expect(s.indices.length).toBeGreaterThan(0);
      const maxIdx = Math.max(...s.indices);
      expect(maxIdx).toBeLessThan(s.positions.length / 3);
      // world center should be near affine*(12,12,12) = (14,14,14)
      let mx = 0,
        my = 0,
        mz = 0;
      const n = s.positions.length / 3;
      for (let v = 0; v < n; v++) {
        mx += s.positions[v * 3]!;
        my += s.positions[v * 3 + 1]!;
        mz += s.positions[v * 3 + 2]!;
      }
      expect(mx / n).toBeGreaterThan(10);
      expect(mx / n).toBeLessThan(18);
    }
  });

  it('throws when nothing exceeds threshold', () => {
    const data = new Float32Array(8 * 8 * 8).fill(0.001);
    expect(() =>
      extractVoxelShells(
        { data, shape: [8, 8, 8], affine },
        { threshold: 1.0, nLevels: 4 }
      )
    ).toThrow(/no voxels found above threshold/);
  });
});
