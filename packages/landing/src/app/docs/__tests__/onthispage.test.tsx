import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OnThisPage from '../OnThisPage';

type ObserverCb = (entries: Partial<IntersectionObserverEntry>[]) => void;

let captured: { cb: ObserverCb; observed: string[] } | null = null;

class FakeObserver {
  cb: ObserverCb;
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb as ObserverCb;
    captured = { cb: this.cb, observed: [] };
  }
  observe(el: Element) {
    captured?.observed.push(el.id);
  }
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('IntersectionObserver', FakeObserver);

afterEach(() => {
  captured = null;
  document.body.innerHTML = '';
});

describe('OnThisPage', () => {
  it('observes every toc target element present in the document', () => {
    const a = document.createElement('div');
    a.id = 'alpha';
    document.body.appendChild(a);
    render(
      <OnThisPage
        items={[
          { id: 'alpha', label: 'Alpha' },
          { id: 'beta', label: 'Beta' },
        ]}
      />
    );
    expect(captured?.observed).toEqual(['alpha']);
  });

  it('marks the intersecting entry active', () => {
    const a = document.createElement('div');
    a.id = 'alpha';
    const b = document.createElement('div');
    b.id = 'beta';
    document.body.append(a, b);
    const { container } = render(
      <OnThisPage
        items={[
          { id: 'alpha', label: 'Alpha' },
          { id: 'beta', label: 'Beta' },
        ]}
      />
    );
    act(() => {
      captured?.cb([
        {
          isIntersecting: false,
          target: a,
        } as Partial<IntersectionObserverEntry>,
        {
          isIntersecting: true,
          target: b,
        } as Partial<IntersectionObserverEntry>,
      ]);
    });
    const beta = container.querySelector('a[href="#beta"]');
    expect(beta?.className).toContain('text-primary');
    const alpha = container.querySelector('a[href="#alpha"]');
    expect(alpha?.className).not.toContain('text-primary');
  });

  it('renders with an empty items list', () => {
    const { container } = render(<OnThisPage items={[]} />);
    expect(container.querySelector('nav')).toBeTruthy();
  });
});
