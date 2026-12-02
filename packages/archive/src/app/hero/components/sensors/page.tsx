import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'Sensors',
  description:
    'The hero constellation’s fNIRS light pulses travelling source-to-detector paths, over the particle cloud.',
  alternates: { canonical: '/hero/components/sensors' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[5]}
        layers={['lit', 'pts']}
        title="Sensors"
        blurb="fNIRS light pulses on source→detector paths"
      />
    </div>
  </main>
);

export default Page;
