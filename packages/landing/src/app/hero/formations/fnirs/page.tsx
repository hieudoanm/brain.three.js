import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../../components/HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'fNIRS formation',
  description:
    'The hero constellation’s fNIRS formation — optical channels with light pulses along source-to-detector paths.',
  alternates: { canonical: '/hero/formations/fnirs' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[5]}
        title="fNIRS"
        blurb="formation 6 of 7 — optical channels"
      />
    </div>
  </main>
);

export default Page;
