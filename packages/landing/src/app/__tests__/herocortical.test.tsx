import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: (props: { kind: string; options?: Record<string, unknown> }) => (
    <div
      data-testid="brainplot"
      data-kind={props.kind}
      data-atlas={String(props.options?.atlas ?? '')}
    />
  ),
}));

import HeroCorticalPlot from '../hero-cortical-plot';

describe('HeroCorticalPlot', () => {
  it('renders the independent cortical GLB atlas', () => {
    render(<HeroCorticalPlot />);
    const plot = screen.getByTestId('brainplot');
    expect(plot.getAttribute('data-kind')).toBe('cortical');
    expect(plot.getAttribute('data-atlas')).toBe('brainthree20');
  });
});
