import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: () => <div data-testid="brainplot" />,
}));

import { GALLERY_PLOTS } from '@/lib/demo-plots';
import GalleryDetailClient from '../gallery-detail-client';
import GalleryExamplePage, {
  generateMetadata,
  generateStaticParams,
} from '../page';

describe('gallery detail route', () => {
  it('generates one static route for every gallery example', () => {
    expect(generateStaticParams()).toEqual(
      GALLERY_PLOTS.map((entry) => ({ id: entry.id }))
    );
  });

  it('generates metadata for known examples and empty metadata for unknown ids', async () => {
    const entry = GALLERY_PLOTS[0]!;
    await expect(
      generateMetadata({ params: Promise.resolve({ id: entry.id }) })
    ).resolves.toMatchObject({
      title: entry.title,
      description: entry.blurb,
      alternates: { canonical: `/gallery/${entry.id}/` },
    });
    await expect(
      generateMetadata({ params: Promise.resolve({ id: 'missing' }) })
    ).resolves.toEqual({});
  });

  it('returns the detail client for a known example', async () => {
    const entry = GALLERY_PLOTS[0]!;
    const element = await GalleryExamplePage({
      params: Promise.resolve({ id: entry.id }),
    });
    expect(element.props.id).toBe(entry.id);
  });

  it('rejects unknown static detail routes', async () => {
    await expect(
      GalleryExamplePage({ params: Promise.resolve({ id: 'missing' }) })
    ).rejects.toThrow();
  });

  it('renders a recoverable unknown-example state in the client fallback', () => {
    render(<GalleryDetailClient id="missing" />);
    expect(
      screen.getByRole('heading', { name: 'Example not found' })
    ).toBeTruthy();
    expect(screen.getByText('missing')).toBeTruthy();
  });
});
