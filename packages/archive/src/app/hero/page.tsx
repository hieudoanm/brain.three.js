import type { Metadata } from 'next';
import type { FC } from 'react';
import Link from 'next/link';
import { FORM_MID, FORM_NAMES } from './timing';

export const metadata: Metadata = {
  title: 'Hero',
  description:
    'The hero constellation broken into its render layers and seven formations — each as its own page.',
  alternates: { canonical: '/hero' },
};

const LAYERS = [
  {
    href: '/hero/components/all',
    name: 'All layers',
    blurb: 'every render pass',
  },
  {
    href: '/hero/components/particles',
    name: 'Particles',
    blurb: '8,100 formation points',
  },
  {
    href: '/hero/components/digits',
    name: 'Digits',
    blurb: '20,000 glyph particles',
  },
  {
    href: '/hero/components/occluder',
    name: 'Occluder',
    blurb: 'head volume + BOLD',
  },
  {
    href: '/hero/components/sensors',
    name: 'Sensors',
    blurb: 'fNIRS light paths',
  },
];

const FORM_TITLES: Record<(typeof FORM_NAMES)[number], string> = {
  open: 'Open',
  eeg: 'EEG',
  meg: 'MEG',
  ieeg: 'iEEG',
  fmri: 'fMRI',
  fnirs: 'fNIRS',
  mix: 'Mix',
};

const FORM_BLURBS: Record<(typeof FORM_NAMES)[number], string> = {
  open: 'resting head pose',
  eeg: 'scalp sensor array',
  meg: 'sensor helmet',
  ieeg: 'implanted electrode grid',
  fmri: 'bore scan + BOLD voxels',
  fnirs: 'optical channels',
  mix: 'all modalities combined',
};

const HeroPage: FC = () => (
  <main className="mx-auto w-full max-w-6xl px-5 pt-10 pb-16">
    <h1 className="text-3xl font-bold tracking-tight">Hero constellation</h1>
    <p className="text-base-content/60 mt-2 max-w-2xl">
      Meta’s 8,100-point morphing head→brain, vendored and seekable. Each render
      layer and each of the seven formations is its own page.
    </p>

    <h2 className="mt-10 mb-4 text-sm font-semibold tracking-wide uppercase">
      Components
    </h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {LAYERS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className="card border-base-300 bg-base-100 hover:border-primary/50 rounded-xl border p-4 transition-colors">
          <div className="font-semibold">{l.name}</div>
          <div className="text-base-content/60 mt-1 text-sm">{l.blurb}</div>
        </Link>
      ))}
    </div>

    <h2 className="mt-10 mb-4 text-sm font-semibold tracking-wide uppercase">
      Formations
    </h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {FORM_NAMES.map((name, k) => (
        <Link
          key={name}
          href={`/hero/formations/${name}`}
          className="card border-base-300 bg-base-100 hover:border-primary/50 rounded-xl border p-4 transition-colors">
          <div className="font-semibold">{FORM_TITLES[name]}</div>
          <div className="text-base-content/60 mt-1 text-sm">
            {FORM_BLURBS[name]}
          </div>
          <div className="text-base-content/40 mt-2 font-mono text-xs">
            t = {FORM_MID[k].toFixed(2)}s
          </div>
        </Link>
      ))}
    </div>
  </main>
);

export default HeroPage;
