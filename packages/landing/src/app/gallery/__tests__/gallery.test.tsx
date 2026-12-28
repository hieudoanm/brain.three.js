import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: () => <div data-testid="brainplot" />,
}));

import { exercise } from '@/test-utils/exercise';
import { GALLERY_PLOTS } from '@/lib/demo-plots';
import GalleryClient from '../gallery-client';
import GalleryDetailClient from '../[id]/gallery-detail-client';

describe('GalleryClient', () => {
  it('renders one linked card for every example', async () => {
    await exercise(<GalleryClient />);

    const cards = screen.getAllByRole('link', { name: /^Open example: / });
    expect(cards).toHaveLength(GALLERY_PLOTS.length);
    for (const entry of GALLERY_PLOTS) {
      const card = screen.getByRole('link', {
        name: `Open example: ${entry.title}`,
      });
      expect(card.getAttribute('href')).toBe(`/gallery/${entry.id}`);
      expect(screen.getByText(entry.title)).toBeTruthy();
    }
  });
});

describe('GalleryDetailClient', () => {
  it('renders the selected live example with gallery navigation', async () => {
    const entry = GALLERY_PLOTS[0]!;
    await exercise(<GalleryDetailClient id={entry.id} />);

    expect(
      screen.getByRole('heading', { level: 1, name: entry.title })
    ).toBeTruthy();
    expect(screen.getByTestId('brainplot')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Back to gallery/ }).getAttribute('href')
    ).toBe('/gallery');
  });
});
