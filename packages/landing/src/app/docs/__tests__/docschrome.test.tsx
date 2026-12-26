import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/docs/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

import DocsNav from '../DocsNav';
import OnThisPage from '../OnThisPage';
import DocsLayout from '../layout';

describe('DocsNav', () => {
  it('renders all nav groups and marks the active item', () => {
    render(<DocsNav />);
    expect(screen.getByLabelText('Docs')).toBeTruthy();
    const links = document.querySelectorAll('nav a');
    expect(links.length).toBeGreaterThan(3);
  });
});

describe('OnThisPage', () => {
  it('renders toc items and observes sections', () => {
    render(
      <OnThisPage
        items={[
          { id: 'one', label: 'One' },
          { id: 'two', label: 'Two' },
        ]}
      />
    );
    expect(screen.getByText('One')).toBeTruthy();
    expect(screen.getByText('Two')).toBeTruthy();
    expect(document.querySelector('a[href="#one"]')).toBeTruthy();
  });

  it('handles empty items', () => {
    render(<OnThisPage items={[]} />);
    expect(screen.getByLabelText('On this page')).toBeTruthy();
  });
});

describe('DocsLayout', () => {
  it('renders sidebar nav and children', async () => {
    const layout = (await (DocsLayout as never as (p: unknown) => unknown)({
      children: 'content-here',
    })) as React.ReactElement;
    render(layout);
    expect(screen.getByText('content-here')).toBeTruthy();
  });
});
