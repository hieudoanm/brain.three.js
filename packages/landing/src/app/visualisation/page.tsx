import type { Metadata } from 'next';
import type { FC } from 'react';
import VisualisationTabs from '@/components/organisms/VisualisationTabs';

export const metadata: Metadata = {
  title: 'Visualisation',
  description:
    'Cinematic brain visualisations — the FlyWire connectome as glowing points and Meta’s universal human cortex with crossfading region maps.',
  alternates: { canonical: '/visualisation' },
};

const VisualisationPage: FC = () => <VisualisationTabs />;

export default VisualisationPage;
