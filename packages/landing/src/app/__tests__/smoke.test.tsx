import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

async function renderPage(
  page: unknown,
  props: Record<string, unknown>
): Promise<string> {
  const result = await (page as (p: unknown) => unknown)(props);
  return renderToStaticMarkup(result as ReactElement);
}

describe('docs/[[...slug]] page', () => {
  it('renders without crashing', async () => {
    const mod = await import('../docs/[[...slug]]/page');
    const params =
      typeof mod.generateStaticParams === 'function'
        ? await mod.generateStaticParams()
        : [{}];
    const first = params[0] ?? {};
    const props = {
      params: Promise.resolve(first),
      searchParams: Promise.resolve({}),
    };
    const html = await renderPage(mod.default, props as never);
    expect(html.length).toBeGreaterThan(0);
  });
  it('generates metadata', async () => {
    const mod = await import('../docs/[[...slug]]/page');
    const params = await mod.generateStaticParams();
    const meta = await mod.generateMetadata({
      params: Promise.resolve(params[0] ?? {}),
    });
    expect(meta).toBeTruthy();
  });
  it('generates metadata for a nested documentation page', async () => {
    const mod = await import('../docs/[[...slug]]/page');
    const params = await mod.generateStaticParams();
    const nested = params.find(
      (param) => Array.isArray(param.slug) && param.slug.length > 0
    );
    expect(nested).toBeTruthy();
    const meta = await mod.generateMetadata({
      params: Promise.resolve(nested ?? {}),
    });
    expect(meta.title).toBeTruthy();
    expect(meta.alternates?.canonical).toMatch(/^\/docs\/.+\/$/);
  });
});

describe('gallery page', () => {
  it('renders without crashing', async () => {
    const mod = await import('../gallery/page');
    const props = {
      params: Promise.resolve({}),
      searchParams: Promise.resolve({}),
    };
    const html = await renderPage(mod.default, props as never);
    expect(html.length).toBeGreaterThan(0);
  });
});

describe('page.tsx page', () => {
  it('renders without crashing', async () => {
    const mod = await import('../page');
    const props = {
      params: Promise.resolve({}),
      searchParams: Promise.resolve({}),
    };
    const html = await renderPage(mod.default, props as never);
    expect(html.length).toBeGreaterThan(0);
  });
});
