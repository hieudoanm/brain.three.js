import { describe, expect, it } from 'vitest';
import { parseColor } from '../src/color/mapToColors';

describe('parseColor', () => {
  it('preserves alpha from RGBA tuples', () => {
    expect(parseColor([0.2, 0.4, 0.6, 0.5])).toEqual([0.2, 0.4, 0.6, 0.5]);
    expect(parseColor([255, 102, 0, 128])).toEqual([1, 0.4, 0, 128 / 255]);
  });
});
