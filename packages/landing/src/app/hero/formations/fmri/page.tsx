import type { Metadata } from 'next';
import type { FC } from 'react';
import HeroSeek from '../../components/HeroSeek';
import { FORM_MID } from '../../timing';

export const metadata: Metadata = {
  title: 'fMRI formation',
  description:
    'The hero constellation’s fMRI formation — the bore scan sweeping through the head with BOLD voxel patches.',
  alternates: { canonical: '/hero/formations/fmri' },
};

const Page: FC = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
    <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
      <HeroSeek
        className="absolute inset-0"
        t={FORM_MID[4]}
        title="fMRI"
        blurb="formation 5 of 7 — bore scan + BOLD voxels"
      />
    </div>
  </main>
);

export default Page;
