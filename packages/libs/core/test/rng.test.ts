import { describe, expect, it } from 'vitest';
import { npRandomStateRand, PythonRandom } from '../src/color/pyrandom';

describe('pyrandom', () => {
  it('matches np.random.RandomState(seed).rand()', () => {
    expect(npRandomStateRand(42)).toBeCloseTo(0.3745401188473625, 15);
  });
  it('matches random.Random(seed).shuffle()', () => {
    const a = [...Array(14).keys()];
    new PythonRandom(42).shuffle(a);
    expect(a).toEqual([8, 12, 7, 6, 13, 11, 5, 2, 9, 3, 4, 0, 1, 10]);
    const b = [...Array(10).keys()];
    new PythonRandom(7).shuffle(b);
    expect(b).toEqual([8, 3, 1, 4, 7, 0, 9, 6, 2, 5]);
  });
});
