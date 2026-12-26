import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/molecules/BrainPlot', () => ({
  BrainPlot: () => <div data-testid="brainplot" />,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/gallery/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

import { exercise } from '@/test-utils/exercise';
import GalleryClient from '../gallery-client';

describe('GalleryClient', () => {
  it('exercises the interactive gallery', async () => {
    await exercise(<GalleryClient />);
    expect(document.body.innerHTML.length).toBeGreaterThan(0);
  });
});
