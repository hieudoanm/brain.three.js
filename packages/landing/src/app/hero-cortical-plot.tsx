'use client';

import { BrainPlot } from '@/components/molecules/BrainPlot';

export default function HeroCorticalPlot() {
  return (
    <BrainPlot
      kind="brain"
      options={{
        atlas: 'brain',
        systems: ['cortical'],
        style: 'default',
        zoom: 0.9,
        views: ['superior'],
        size: { width: 640, height: 480 },
      }}
      fit
      rotatable
      className="block w-full"
      style={{ minHeight: 300 }}
    />
  );
}
