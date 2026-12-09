import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'Particles',
  description:
    'The hero constellation’s 8,100 formation particles isolated from the other render layers.',
  alternates: { canonical: '/hero/components/particles' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[6]}
        layers={['pts']}
        title="Particles"
        blurb="8,100 points on the mix formation"
      />
    </div>
  </main>
);

export default Page;
