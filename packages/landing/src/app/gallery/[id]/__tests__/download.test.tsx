import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlotHandle } from '@brain.three.js/core';

const hookState = vi.hoisted(() => ({
  onHandle: null as ((h: PlotHandle | null) => void) | null,
}));

vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: (props: { onHandle?: (h: PlotHandle | null) => void }) => {
    hookState.onHandle = props.onHandle ?? null;
    return <div data-testid="brainplot" />;
  },
}));

import { GALLERY_PLOTS } from '@/lib/demo-plots';
import GalleryDetailClient from '../gallery-detail-client';

function fakeHandle() {
  return {
    element: document.createElement('div'),
    update: vi.fn(),
    toPNG: vi.fn(async () => 'data:image/png;base64,AAAA'),
    dispose: vi.fn(),
  } as unknown as PlotHandle & { toPNG: ReturnType<typeof vi.fn> };
}

function captureClicks() {
  const clicks: HTMLAnchorElement[] = [];
  const spy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this);
    });
  return { clicks, spy };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('gallery detail download', () => {
  it('does nothing when the plot handle is not ready', async () => {
    const entry = GALLERY_PLOTS[0]!;
    render(<GalleryDetailClient id={entry.id} />);
    const { clicks } = captureClicks();
    fireEvent.click(screen.getByRole('button', { name: /png/i }));
    await act(async () => {});
    expect(clicks).toHaveLength(0);
  });

  it('downloads a png through the live handle', async () => {
    const entry = GALLERY_PLOTS[0]!;
    render(<GalleryDetailClient id={entry.id} />);
    const handle = fakeHandle();
    act(() => {
      hookState.onHandle?.(handle);
    });
    const { clicks } = captureClicks();
    fireEvent.click(screen.getByRole('button', { name: /png/i }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(handle.toPNG).toHaveBeenCalled();
    expect(clicks).toHaveLength(1);
    expect(clicks[0]!.download).toBe(`${entry.id}.png`);
    expect(clicks[0]!.href).toContain('data:image/png');
  });

  it('shows the rendering state while the png is generated', async () => {
    const entry = GALLERY_PLOTS[0]!;
    render(<GalleryDetailClient id={entry.id} />);
    let resolvePNG: (v: string) => void = () => {};
    const handle = {
      element: document.createElement('div'),
      update: vi.fn(),
      toPNG: vi.fn(
        () =>
          new Promise<string>((res) => {
            resolvePNG = res;
          })
      ),
      dispose: vi.fn(),
    } as unknown as PlotHandle;
    act(() => {
      hookState.onHandle?.(handle);
    });
    captureClicks();
    fireEvent.click(screen.getByRole('button', { name: /png/i }));
    expect(screen.getByRole('button', { name: /rendering/i })).toBeTruthy();
    await act(async () => {
      resolvePNG('data:image/png;base64,AAAA');
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: /png/i })).toBeTruthy();
  });
});
