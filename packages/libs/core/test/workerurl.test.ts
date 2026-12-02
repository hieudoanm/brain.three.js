import { describe, expect, it } from 'vitest';
import { defaultWorkerBase, resolveWorkerUrl } from '../src/data/manifest';

describe('resolveWorkerUrl', () => {
  it('resolves the emitted file name against a configured baseUrl', () => {
    expect(
      resolveWorkerUrl('/assets/vol.worker-ABC123.js', {
        baseUrl: 'https://example.com/brain.three.js/assets',
      })
    ).toBe('https://example.com/brain.three.js/assets/vol.worker-ABC123.js');
  });

  it('falls back to the module-relative dist/assets dir', () => {
    const url = resolveWorkerUrl('/assets/voxel.worker-XYZ.js');
    expect(url.endsWith('/assets/voxel.worker-XYZ.js')).toBe(true);
    expect(url.startsWith(defaultWorkerBase())).toBe(true);
  });

  it('passes dev-server worker URLs through untouched', () => {
    const dev = '/src/worker/vol.worker.ts?worker_file&type=module&lang.ts';
    expect(resolveWorkerUrl(dev)).toBe(dev);
  });
});
