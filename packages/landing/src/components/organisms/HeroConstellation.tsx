'use client';

import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { PiSparkle } from 'react-icons/pi';
import { loadHero } from '@/lib/meta/load.js';
import HeroView from '@/components/meta/hero/component.jsx';
import LayerCard from '@/components/meta/hero/layer-card.jsx';

// Meta's hero constellation, ported to three.js (src/components/meta/hero/)
// — the packed formations are bundled via src/lib/meta instead of public/vendor.

const CARDS: {
  kind: 'brain' | 'head';
  label: string;
  form?: number;
  hideMeg?: boolean;
  only?: number[];
}[] = [
  { kind: 'brain', label: 'Head', hideMeg: true },
  { kind: 'head', label: 'Brain' },
  { kind: 'brain', label: 'EEG', form: 1, only: [10, 11, 12] },
  { kind: 'brain', label: 'MEG', form: 2, only: [20, 21] },
  { kind: 'brain', label: 'iEEG', form: 3, only: [4, 30, 31, 32, 33, 34] },
  { kind: 'brain', label: 'fMRI', form: 4, only: [60, 61] },
  { kind: 'brain', label: 'fNIRS', form: 5, only: [50, 51, 52, 53, 54] },
];

const HeroConstellation: FC<{ className?: string }> = ({ className }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    loadHero()
      .then(() => !dead && setReady(true))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  return (
    <div className={className ?? 'absolute inset-0'}>
      {ready && (
        <div className="meta-hero flex h-full min-h-0 flex-col">
          <HeroView className="relative min-h-0 flex-1" />
          <div className="meta-hero-cards">
            {CARDS.map((c) => (
              <LayerCard key={c.label} {...c} />
            ))}
          </div>
        </div>
      )}

      <div
        id="hero-title"
        className="card border-base-300 bg-base-100/85 absolute top-3 left-3 z-10 rounded-xl border px-3 py-2 shadow backdrop-blur">
        <div className="flex items-center gap-2">
          <PiSparkle className="text-primary h-4 w-4" />
          <span className="text-xs font-semibold tracking-wide uppercase">
            Hero constellation
          </span>
        </div>
        <p className="text-base-content/60 mt-0.5 text-[11px]">
          8,100 points · morphing head → brain formations
        </p>
      </div>
    </div>
  );
};

export default HeroConstellation;
