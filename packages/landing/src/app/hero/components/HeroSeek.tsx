'use client';

import { useEffect, useRef } from 'react';
import type { FC } from 'react';
import { PiSparkle } from 'react-icons/pi';
import type { HeroLayer } from '../timing';

// Renders one static frame of the vendored hero constellation at time `t`
// with an optional render-layer mask (__HERO_LAYERS, patched into hero.js).

const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
const DIR = `${BASE}/vendor/hero`;

const SCRIPTS = [
  `${DIR}/formations_0.js`,
  `${DIR}/formations_1.js`,
  `${DIR}/formations_2.js`,
  `${DIR}/formations_3.js`,
  `${DIR}/hero.js`,
];

interface HeroSeek {
  seek: (t: number) => void;
}

declare global {
  interface Window {
    HeroConstellation?: { mount: (el: HTMLElement) => void };
    HERO_CONSTELLATION_PARTS?: string[];
    HERO_CONSTELLATION?: unknown;
    ASSETS?: Record<string, string>;
    __HERO_SEEK?: boolean;
    __HERO_LAYERS?: Set<HeroLayer>;
  }
}

interface HeroMount extends HTMLElement {
  __hero?: HeroSeek;
}

let scriptPromise: Promise<void> | null = null;
function loadScripts(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.HeroConstellation) return Promise.resolve();
  scriptPromise ??= (async () => {
    window.ASSETS = {
      'assets/hero_constellation/poster.webp': `${DIR}/poster.webp`,
      'assets/hero_constellation/devices.webp': `${DIR}/poster.webp`,
    };
    window.HERO_CONSTELLATION_PARTS = [];
    window.__HERO_SEEK = true; // patched hero.js: record mode without ?record=1
    for (const src of SCRIPTS) {
      await new Promise<void>((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`failed to load ${src}`));
        document.head.appendChild(s);
      });
    }
  })();
  return scriptPromise;
}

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
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current as HeroMount | null;
    if (!el) return;
    let dead = false;

    window.__HERO_LAYERS = layers ? new Set(layers) : undefined;

    (async () => {
      try {
        await loadScripts();
        if (dead || !window.HeroConstellation) return;
        window.HeroConstellation.mount(el);
        el.__hero?.seek(t);
      } catch {
        // leave empty stage on script failure
      }
    })();

    // record mode has no ResizeObserver — re-seek on container resize
    const ro = new ResizeObserver(() => {
      el.__hero?.seek(t);
    });
    ro.observe(el);

    return () => {
      dead = true;
      ro.disconnect();
      el.innerHTML = '';
      window.__HERO_LAYERS = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seek once per page
  }, []);

  return (
    <div className={className ?? 'absolute inset-0'}>
      <div ref={hostRef} className="hero-host absolute inset-0" />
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
