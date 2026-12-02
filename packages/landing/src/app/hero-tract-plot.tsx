'use client';

import { BrainPlot } from '@/components/molecules/BrainPlot';
import { moduleAssetBase } from '@/lib/site';

/** per-tract scalar values — deterministic stand-in for tract measurements */
async function prepare() {
  const mod = await import('@brain.three.js/core');
  const a = { baseUrl: moduleAssetBase() };
  const names = await mod.getAtlasRegions('xtract_tiny', 'tracts', a);
  const data: Record<string, number> = {};
  names.forEach((name, i) => {
    data[name] = Math.sin(i * 1.7);
  });
  return { atlas: 'xtract_tiny', data };
}

export default function HeroTractPlot() {
  return (
    <BrainPlot
      kind="tracts"
      options={{
        cmap: 'coolwarm',
        alpha: 0.9,
        style: 'default',
        zoom: 0.9,
        views: ['superior'],
        size: { width: 640, height: 480 },
      }}
      prepare={prepare}
      fit
      className="block w-full"
      style={{ minHeight: 300 }}
    />
  );
}
