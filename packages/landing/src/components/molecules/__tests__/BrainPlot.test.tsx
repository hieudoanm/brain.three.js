import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlotHandle } from '@brain.three.js/core';

const hookState = vi.hoisted(() => ({
  options: null as {
    onHandle?: (handle: PlotHandle | null) => void;
  } | null,
}));

vi.mock('@brain.three.js/react', () => ({
  useBrainPlot: (options: typeof hookState.options) => {
    hookState.options = options;
    return {
      boxRef: { current: null },
      containerRef: { current: null },
      ready: true,
      error: null,
      visible: true,
    };
  },
}));

import { BrainPlot } from '../BrainPlot';

function fakeHandle() {
  return {
    element: document.createElement('div'),
    update: vi.fn(),
    toPNG: vi.fn(async () => 'data:image/png;base64,'),
    dispose: vi.fn(),
    rotate: vi.fn(() => ({ yaw: 0, pitch: 0, roll: 0 })),
    setRotation: vi.fn(() => ({ yaw: 0, pitch: 0, roll: 0 })),
  } as unknown as PlotHandle & {
    rotate: ReturnType<typeof vi.fn>;
    setRotation: ReturnType<typeof vi.fn>;
  };
}

describe('BrainPlot rotation controls', () => {
  it('orbits and resets through the live plot handle', () => {
    const onHandle = vi.fn();
    render(<BrainPlot kind="brain" rotatable onHandle={onHandle} />);

    const right = screen.getByLabelText('Rotate right');
    expect(right).toHaveProperty('disabled', true);

    const handle = fakeHandle();
    act(() => {
      hookState.options?.onHandle?.(handle);
    });

    expect(onHandle).toHaveBeenCalledWith(handle);
    expect(right).toHaveProperty('disabled', false);

    fireEvent.click(screen.getByLabelText('Rotate right'));
    expect(handle.rotate).toHaveBeenCalledWith({ yaw: 15 });
    fireEvent.click(screen.getByLabelText('Rotate left'));
    expect(handle.rotate).toHaveBeenCalledWith({ yaw: -15 });
    fireEvent.click(screen.getByLabelText('Rotate up'));
    expect(handle.rotate).toHaveBeenCalledWith({ pitch: 15 });
    fireEvent.click(screen.getByLabelText('Rotate down'));
    expect(handle.rotate).toHaveBeenCalledWith({ pitch: -15 });
    fireEvent.click(screen.getByLabelText('Reset rotation'));
    expect(handle.setRotation).toHaveBeenCalledWith({
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
  });

  it('orbits with arrow keys when the plot is focused', () => {
    render(<BrainPlot kind="brain" rotatable rotationStep={30} />);
    const plot = screen.getByRole('group', {
      name: 'Interactive brain plot rotation area',
    });
    expect(plot).toHaveProperty('tabIndex', 0);

    fireEvent.keyDown(plot, { key: 'ArrowRight' });

    const handle = fakeHandle();
    act(() => {
      hookState.options?.onHandle?.(handle);
    });

    fireEvent.keyDown(plot, { key: 'ArrowRight' });
    expect(handle.rotate).toHaveBeenLastCalledWith({ yaw: 30 });
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    expect(handle.rotate).toHaveBeenLastCalledWith({ yaw: -30 });
    fireEvent.keyDown(plot, { key: 'ArrowUp' });
    expect(handle.rotate).toHaveBeenLastCalledWith({ pitch: 30 });
    fireEvent.keyDown(plot, { key: 'ArrowDown' });
    expect(handle.rotate).toHaveBeenLastCalledWith({ pitch: -30 });
    fireEvent.keyDown(plot, { key: 'Home' });
    expect(handle.setRotation).toHaveBeenLastCalledWith({
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    fireEvent.keyDown(plot, { key: '0' });
    expect(handle.setRotation).toHaveBeenCalledTimes(2);

    const rotations = handle.rotate.mock.calls.length;
    fireEvent.keyDown(plot, { key: 'ArrowRight', ctrlKey: true });
    fireEvent.keyDown(plot, { key: 'ArrowRight', metaKey: true });
    expect(handle.rotate).toHaveBeenCalledTimes(rotations);
  });
});
