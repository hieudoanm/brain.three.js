import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

let mockPath = '/docs/';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

import DocPager from '../DocPager';
import { DOCS_PAGES } from '../nav';

describe('DocPager', () => {
  it('shows only Next on the first page', () => {
    mockPath = DOCS_PAGES[0].href;
    const { container } = render(<DocPager />);
    expect(screen.getByText(/Next/)).toBeTruthy();
    expect(screen.queryByText(/Previous/)).toBeNull();
    expect(container.querySelector('nav')).toBeTruthy();
  });

  it('shows both links on a middle page', () => {
    mockPath = DOCS_PAGES[1].href;
    render(<DocPager />);
    expect(screen.getByText(/Next/)).toBeTruthy();
    expect(screen.getByText(/Previous/)).toBeTruthy();
  });

  it('shows only Previous on the last page', () => {
    mockPath = DOCS_PAGES[DOCS_PAGES.length - 1].href;
    render(<DocPager />);
    expect(screen.getByText(/Previous/)).toBeTruthy();
    expect(screen.queryByText(/Next/)).toBeNull();
  });

  it('renders nothing for unknown paths', () => {
    mockPath = '/nowhere/';
    const { container } = render(<DocPager />);
    expect(container.innerHTML).toBe('');
  });

  it('matches paths without trailing slash', () => {
    mockPath = DOCS_PAGES[1].href.slice(0, -1);
    const { container } = render(<DocPager />);
    expect(container.querySelector('nav')).toBeTruthy();
  });
});
