'use client';

import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { PiSparkle } from 'react-icons/pi';
import { loadHero } from '@/lib/meta/load.js';
import HeroView from '@/components/meta/hero/component.jsx';
import type { HeroLayer } from '../timing';

// Renders one static frame of the hero constellation at time `t` with an
// optional render-layer mask — backed by the three.js port, not vendor hero.js.

interface HeroSeekProps {
  t: number;
  layers?: HeroLayer[];
  title: string;
  blurb: string;
  className?: string;
}

const HeroSeek: FC<HeroSeekProps> = ({
  t,
  layers,
  title,
  blurb,
  className,
}) => {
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
        <HeroView className="absolute inset-0" frozenT={t} layers={layers} />
      )}
      <div className="card border-base-300 bg-base-100/85 absolute top-3 left-3 rounded-xl border px-3 py-2 shadow backdrop-blur">
        <div className="flex items-center gap-2">
          <PiSparkle className="text-primary h-4 w-4" />
          <span className="text-xs font-semibold tracking-wide uppercase">
            {title}
          </span>
        </div>
        <p className="text-base-content/60 mt-0.5 text-[11px]">{blurb}</p>
      </div>
    </div>
  );
};

export default HeroSeek;
