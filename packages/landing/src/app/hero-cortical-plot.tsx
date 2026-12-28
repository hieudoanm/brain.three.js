'use client';

import { BrainPlot } from '@/components/molecules/BrainPlot';

export default function HeroCorticalPlot() {
  return (
    <BrainPlot
      kind="cortical"
      options={{
        atlas: 'brainthree20',
        style: 'default',
        zoom: 0.9,
        views: ['superior'],
        size: { width: 640, height: 480 },
      }}
      fit
      className="block w-full"
      style={{ minHeight: 300 }}
    />
  );
}
