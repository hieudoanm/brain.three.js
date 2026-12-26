import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@brain.three.js/core', () => ({
  getAtlasRegions: async () => ['tract_a', 'tract_b', 'tract_c'],
}));

const captured: { prepare?: () => Promise<unknown> } = {};
vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: (props: { prepare?: () => Promise<unknown>; kind: string }) => {
    captured.prepare = props.prepare;
    return <div data-testid="brainplot" data-kind={props.kind} />;
  },
}));

import HeroTractPlot from '../hero-tract-plot';

describe('HeroTractPlot', () => {
  it('renders the BrainPlot with tracts kind', () => {
    render(<HeroTractPlot />);
    expect(screen.getByTestId('brainplot').getAttribute('data-kind')).toBe(
      'tracts'
    );
  });

  it('prepares deterministic per-tract scalars', async () => {
    render(<HeroTractPlot />);
    const prepared = (await captured.prepare?.()) as {
      atlas: string;
      data: Record<string, number>;
    };
    expect(prepared.atlas).toBe('xtract_tiny');
    expect(Object.keys(prepared.data)).toEqual([
      'tract_a',
      'tract_b',
      'tract_c',
    ]);
    expect(typeof prepared.data.tract_a).toBe('number');
  });
});
