import { describe, expect, it } from 'vitest';
import { percentileLinear } from '../src/plots/connectome';

describe('percentileLinear (numpy linear method)', () => {
  it('matches numpy.percentile', () => {
    const vals = [1, 2, 3, 4];
    expect(percentileLinear(vals, 50)).toBeCloseTo(2.5);
    expect(percentileLinear(vals, 25)).toBeCloseTo(1.75);
    expect(percentileLinear(vals, 95)).toBeCloseTo(3.85);
    expect(percentileLinear(vals, 0)).toBe(1);
    expect(percentileLinear(vals, 100)).toBe(4);
  });
  it('handles unsorted input and single value', () => {
    expect(percentileLinear([4, 1, 3, 2], 50)).toBeCloseTo(2.5);
    expect(percentileLinear([7], 95)).toBe(7);
    expect(Number.isNaN(percentileLinear([], 50))).toBe(true);
  });
});
