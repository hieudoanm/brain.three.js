import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../../components/HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'Open formation',
  description:
    'The hero constellation’s open formation — the resting head pose before the brain forms assemble.',
  alternates: { canonical: '/hero/formations/open' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[0]}
        title="Open"
        blurb="formation 1 of 7 — resting head pose"
      />
    </div>
  </main>
);

export default Page;
