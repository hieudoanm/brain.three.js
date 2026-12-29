import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlotHandle } from '@brain.three.js/core';

const hookState = vi.hoisted(() => ({
  options: null as { onHandle?: (h: PlotHandle | null) => void } | null,
  mock: {
    ready: true,
    error: null as string | null,
    visible: true,
  },
}));

vi.mock('@brain.three.js/react', () => ({
  useBrainPlot: (options: typeof hookState.options) => {
    hookState.options = options;
    return {
      boxRef: { current: null },
      containerRef: { current: null },
      ready: hookState.mock.ready,
      error: hookState.mock.error,
      visible: hookState.mock.visible,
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
  } as unknown as PlotHandle & { rotate: ReturnType<typeof vi.fn> };
}

describe('BrainPlot states and keyboard rotation', () => {
  it('shows the error state when the hook reports one', () => {
    hookState.mock = { ready: false, error: 'boom', visible: true };
    render(<BrainPlot kind="brain" />);
    expect(screen.getByText(/failed to render plot: boom/i)).toBeTruthy();
    hookState.mock = { ready: true, error: null, visible: true };
  });

  it('shows the rendering overlay while visible but not ready', () => {
    hookState.mock = { ready: false, error: null, visible: true };
    render(<BrainPlot kind="brain" />);
    expect(screen.getByText(/rendering plot/i)).toBeTruthy();
    hookState.mock = { ready: true, error: null, visible: true };
  });

  it('rotates with arrow keys and ignores modified or unrelated keys', () => {
    hookState.mock = { ready: true, error: null, visible: true };
    const { container } = render(<BrainPlot kind="brain" rotatable />);
    const handle = fakeHandle();
    act(() => {
      hookState.options?.onHandle?.(handle);
    });
    const region = container.querySelector('[role="group"]')!;
    expect(region.getAttribute('tabindex')).toBe('0');

    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(handle.rotate).toHaveBeenCalledWith({ yaw: -15 });
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(handle.rotate).toHaveBeenCalledWith({ yaw: 15 });
    fireEvent.keyDown(region, { key: 'ArrowUp' });
    expect(handle.rotate).toHaveBeenCalledWith({ pitch: 15 });
    fireEvent.keyDown(region, { key: 'ArrowDown' });
    expect(handle.rotate).toHaveBeenCalledWith({ pitch: -15 });

    const before = handle.rotate.mock.calls.length;
    fireEvent.keyDown(region, { key: 'ArrowLeft', ctrlKey: true });
    fireEvent.keyDown(region, { key: 'ArrowLeft', metaKey: true });
    fireEvent.keyDown(region, { key: 'ArrowLeft', altKey: true });
    fireEvent.keyDown(region, { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(region, { key: 'x' });
    expect(handle.rotate.mock.calls.length).toBe(before);
  });

  it('renders without rotation affordances when not rotatable', () => {
    hookState.mock = { ready: true, error: null, visible: true };
    const { container } = render(<BrainPlot kind="brain" />);
    expect(container.querySelector('[role="group"]')).toBeNull();
  });
});
