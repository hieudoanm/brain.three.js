import type { MetadataRoute } from 'next';

import { getDocSlugs } from '@/lib/docs';
import { GALLERY_PLOTS } from '@/lib/demo-plots';

export const dynamic = 'force-static';

const SITE_URL = 'https://hieudoanm.github.io/brain.three.js/';

const sitemap = (): MetadataRoute.Sitemap => [
  { url: `${SITE_URL}`, changeFrequency: 'weekly', priority: 1 },
  {
    url: `${SITE_URL}gallery/`,
    changeFrequency: 'weekly',
    priority: 0.8,
  },
  {
    url: `${SITE_URL}docs/`,
    changeFrequency: 'monthly',
    priority: 0.7,
  },
  ...GALLERY_PLOTS.map((entry) => ({
    url: `${SITE_URL}gallery/${entry.id}/`,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  })),
  ...getDocSlugs()
    .filter((s) => s !== '')
    .map((s) => ({
      url: `${SITE_URL}docs/${s}/`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
];

export default sitemap;
