import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const navState = vi.hoisted(() => ({ pathname: '/docs' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navState.pathname,
}));

import DocPager from '../DocPager';
import { DOCS_PAGES } from '../nav';

describe('DocPager branches', () => {
  it('renders nothing for an unknown pathname', () => {
    navState.pathname = '/nowhere';
    const { container } = render(<DocPager />);
    expect(container.querySelector('nav')).toBeNull();
  });

  it('renders only the next link on the first page', () => {
    navState.pathname = DOCS_PAGES[0]!.href;
    const { container } = render(<DocPager />);
    expect(container.textContent).not.toContain('← Previous');
    expect(container.textContent).toContain('Next →');
  });

  it('renders only the previous link on the last page', () => {
    navState.pathname = DOCS_PAGES[DOCS_PAGES.length - 1]!.href;
    const { container } = render(<DocPager />);
    expect(container.textContent).toContain('← Previous');
    expect(container.textContent).not.toContain('Next →');
  });

  it('matches pathnames with a trailing slash variant', () => {
    const middle = DOCS_PAGES[1]!;
    navState.pathname = middle.href.slice(0, -1);
    const { container } = render(<DocPager />);
    expect(container.querySelector('nav')).toBeTruthy();
  });
});
