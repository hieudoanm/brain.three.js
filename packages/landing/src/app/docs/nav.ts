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
      { href: '/docs/guides/volumes/', label: 'Volumes & workers' },
    ],
  },
  {
    group: 'Plot functions',
    items: [
      { href: '/docs/plots/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/voxelwise/', label: 'plotVoxelwise' },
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
