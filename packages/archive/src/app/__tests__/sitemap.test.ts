import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/brain.three.js/';

describe('sitemap', () => {
  it('lists the home route', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(1);
    expect(entries[0].url).toBe(`${SITE_URL}`);
  });

  it('assigns a weekly priority to the home route', () => {
    const [home] = sitemap();
    expect(home.priority).toBe(1);
    expect(home.changeFrequency).toBe('weekly');
  });
});
