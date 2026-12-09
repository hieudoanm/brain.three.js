import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'Occluder',
  description:
    'The hero constellation’s head-volume occluder with fMRI BOLD scan patches, over the particle cloud.',
  alternates: { canonical: '/hero/components/occluder' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[4]}
        layers={['occ', 'pts']}
        title="Occluder"
        blurb="head volume + fMRI BOLD patches"
      />
    </div>
  </main>
);

export default Page;
