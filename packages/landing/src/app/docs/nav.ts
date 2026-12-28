export interface DocsNavItem {
  href: string;
  label: string;
}

export interface DocsNavGroup {
  group: string;
  items: DocsNavItem[];
}

export const DOCS_NAV: DocsNavGroup[] = [
  {
    group: 'Get started',
    items: [
      { href: '/docs/', label: 'Overview' },
      { href: '/docs/guides/quickstart/', label: 'Quickstart' },
    ],
  },
  {
    group: 'Guides',
    items: [
      { href: '/docs/guides/installation/', label: 'Installation' },
      { href: '/docs/guides/assets/', label: 'Assets & atlases' },
    ],
  },
  {
    group: 'Plot function (core)',
    items: [{ href: '/docs/plots/core/brain/', label: 'plotBrain' }],
  },
  {
    group: 'Framework bindings',
    items: [
      { href: '/docs/plots/react/brain/', label: 'React' },
      { href: '/docs/plots/solid/brain/', label: 'Solid' },
      { href: '/docs/plots/vue/brain/', label: 'Vue' },
      { href: '/docs/plots/svelte/brain/', label: 'Svelte' },
    ],
  },
  {
    group: 'Reference',
    items: [
      { href: '/docs/reference/options/', label: 'Shared options' },
      { href: '/docs/reference/api/', label: 'API reference' },
      { href: '/docs/reference/atlases/', label: 'Atlases & data' },
    ],
  },
];

/** Flat ordered list for prev/next pagination. */
export const DOCS_PAGES: DocsNavItem[] = DOCS_NAV.flatMap((g) => g.items);
