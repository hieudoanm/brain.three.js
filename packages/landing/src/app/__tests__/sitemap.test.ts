import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/brain.three.js/';

describe('sitemap', () => {
  it('lists all public routes', () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.slice(0, 3)).toEqual([
      `${SITE_URL}`,
      `${SITE_URL}gallery/`,
      `${SITE_URL}docs/`,
    ]);
    // every gallery detail page and docs page is listed too
    expect(urls.length).toBeGreaterThan(16);
    expect(urls).toContain(`${SITE_URL}gallery/whole-brain-atlas/`);
    expect(urls).toContain(`${SITE_URL}gallery/fnirs-channels/`);
    expect(urls).toContain(`${SITE_URL}docs/guides/quickstart/`);
    expect(urls).toContain(`${SITE_URL}docs/plots/core/brain/`);
  });

  it('assigns a weekly priority to the home route', () => {
    const [home] = sitemap();
    expect(home.priority).toBe(1);
    expect(home.changeFrequency).toBe('weekly');
  });
});
