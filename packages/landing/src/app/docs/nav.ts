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
    group: 'Plot functions (core)',
    items: [
      { href: '/docs/plots/core/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/core/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/core/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/core/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/core/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/core/voxelwise/', label: 'plotVoxelwise' },
    ],
  },
  {
    group: 'React (@brain.three.js/react)',
    items: [
      { href: '/docs/plots/react/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/react/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/react/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/react/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/react/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/react/voxelwise/', label: 'plotVoxelwise' },
    ],
  },
  {
    group: 'Solid (@brain.three.js/solid)',
    items: [
      { href: '/docs/plots/solid/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/solid/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/solid/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/solid/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/solid/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/solid/voxelwise/', label: 'plotVoxelwise' },
    ],
  },
  {
    group: 'Vue (@brain.three.js/vue)',
    items: [
      { href: '/docs/plots/vue/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/vue/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/vue/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/vue/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/vue/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/vue/voxelwise/', label: 'plotVoxelwise' },
    ],
  },
  {
    group: 'Svelte (@brain.three.js/svelte)',
    items: [
      { href: '/docs/plots/svelte/cortical/', label: 'plotCortical' },
      { href: '/docs/plots/svelte/vertexwise/', label: 'plotVertexwise' },
      { href: '/docs/plots/svelte/subcortical/', label: 'plotSubcortical' },
      { href: '/docs/plots/svelte/connectome/', label: 'plotConnectome' },
      { href: '/docs/plots/svelte/tracts/', label: 'plotTracts' },
      { href: '/docs/plots/svelte/voxelwise/', label: 'plotVoxelwise' },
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
