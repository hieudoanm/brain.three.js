import { describe, expect, it } from 'vitest';
import {
  rotateViewConfig,
  rotateViews,
  VIEW_CONFIGS,
} from '../src/render/camera';

function expectCloseVec(actual: readonly number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((value, index) => {
    expect(actual[index]).toBeCloseTo(value, 5);
  });
}

describe('view rotation', () => {
  it('preserves canonical views at zero rotation', () => {
    const rotated = rotateViewConfig(VIEW_CONFIGS.posterior!, {
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    expectCloseVec(rotated.pos, [0, -1, 0]);
    expectCloseVec(rotated.up, [0, 0, 1]);
    expect(rotated.side).toBe('both');
  });

  it('yaws camera directions around anatomical superior', () => {
    const rotated = rotateViewConfig(VIEW_CONFIGS.posterior!, { yaw: 90 });
    expectCloseVec(rotated.pos, [1, 0, 0]);
    expectCloseVec(rotated.up, [0, 0, 1]);
  });

  it('pitches around the view horizontal axis and preserves orthogonality', () => {
    const rotated = rotateViewConfig(VIEW_CONFIGS.left_lateral!, { pitch: 30 });
    const dot =
      rotated.pos[0] * rotated.up[0] +
      rotated.pos[1] * rotated.up[1] +
      rotated.pos[2] * rotated.up[2];
    expect(Math.hypot(...rotated.pos)).toBeCloseTo(1, 5);
    expect(Math.hypot(...rotated.up)).toBeCloseTo(1, 5);
    expect(dot).toBeCloseTo(0, 5);
    expect(rotated.pos[2]).toBeGreaterThan(0);
  });

  it('rotates every configured view without mutating the input', () => {
    const input: [string, typeof VIEW_CONFIGS.posterior][] = [
      ['posterior', VIEW_CONFIGS.posterior!],
    ];
    const original = [...VIEW_CONFIGS.posterior!.pos];
    const rotated = rotateViews(input, { yaw: 45, pitch: 10 });
    expect(rotated).toHaveLength(1);
    expect(VIEW_CONFIGS.posterior!.pos).toEqual(original);
    expect(rotated[0]![1].side).toBe('both');
  });

  it('rejects non-finite angles and degenerate vectors', () => {
    expect(() =>
      rotateViewConfig(VIEW_CONFIGS.posterior!, { yaw: Number.NaN })
    ).toThrow(/finite/);
    expect(() =>
      rotateViewConfig({ pos: [0, 0, 0], up: [0, 0, 1], side: 'both' }, {})
    ).toThrow(/nonzero/);
  });
});
