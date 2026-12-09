'use client';

import { useEffect, useRef } from 'react';
import type { FC } from 'react';
import { PiSparkle } from 'react-icons/pi';

// Meta's hero constellation (vendored in public/vendor/hero/): 8,100 points
// morphing through head/brain formations. hero.js is raw WebGL and exposes
// window.HeroConstellation.mount() when not on aidemos.atmeta.com (TESTING).

const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
const DIR = `${BASE}/vendor/hero`;

const SCRIPTS = [
  `${DIR}/formations_0.js`,
  `${DIR}/formations_1.js`,
  `${DIR}/formations_2.js`,
  `${DIR}/formations_3.js`,
  `${DIR}/hero.js`,
];

declare global {
  interface Window {
    HeroConstellation?: { mount: (el: HTMLElement) => void };
    HERO_CONSTELLATION_PARTS?: string[];
    HERO_CONSTELLATION?: unknown;
    ASSETS?: Record<string, string>;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScripts(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.HeroConstellation) return Promise.resolve();
  scriptPromise ??= (async () => {
    // poster fallback path — asset() resolves through window.ASSETS
    window.ASSETS = {
      'assets/hero_constellation/poster.webp': `${DIR}/poster.webp`,
      'assets/hero_constellation/devices.webp': `${DIR}/poster.webp`,
    };
    window.HERO_CONSTELLATION_PARTS = [];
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

const HeroConstellation: FC<{ className?: string }> = ({ className }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let dead = false;
    let canvas: HTMLCanvasElement | null = null;

    (async () => {
      try {
        await loadScripts();
        if (dead || !window.HeroConstellation) return;
        window.HeroConstellation.mount(el);
        canvas = el.querySelector('canvas');
      } catch {
        // script load failure — leave the empty stage
      }
    })();

    return () => {
      dead = true;
      // mountHero has no destroy(); removing the canvas stops the draw loop's
      // IntersectionObserver target, so RAF idles
      canvas?.remove();
      el.innerHTML = '';
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={`hero-host ${className ?? 'absolute inset-0'}`}>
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
