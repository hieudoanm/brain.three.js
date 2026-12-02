import type { Metadata } from 'next';
import type { FC } from 'react';
import ExplorerClient from '@/components/organisms/ExplorerClient';

export const metadata: Metadata = {
  title: 'Neuron explorer',
  description:
    'Explore the FlyWire whole-brain connectome in 3D — real neuron geometry, synapse clouds, cell-type coloring, and per-neuron inspection.',
  alternates: { canonical: '/explorer' },
};

const ExplorerPage: FC = () => <ExplorerClient />;

export default ExplorerPage;
