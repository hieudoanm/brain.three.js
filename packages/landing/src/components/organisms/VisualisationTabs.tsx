'use client';

import { useState } from 'react';
import type { FC } from 'react';
import BrainBenchmarks from '@/components/organisms/BrainBenchmarks';
import ConnectomeVis from '@/components/organisms/ConnectomeVis';
import HeroConstellation from '@/components/organisms/HeroConstellation';
import UniversalBrain from '@/components/organisms/UniversalBrain';
import { PiAtom, PiBrain, PiChartBar, PiSparkle } from 'react-icons/pi';

type Tab = 'flywire' | 'hero' | 'human' | 'bench';

const TABS: { id: Tab; label: string; icon: FC<{ className?: string }> }[] = [
  { id: 'flywire', label: 'FlyWire', icon: PiAtom },
  { id: 'hero', label: 'Hero', icon: PiSparkle },
  { id: 'human', label: 'Human cortex', icon: PiBrain },
  { id: 'bench', label: 'Benchmarks', icon: PiChartBar },
];

const VisualisationTabs: FC = () => {
  const [tab, setTab] = useState<Tab>('flywire');
  // mount each view once, then keep it alive (hidden) so WebGL state survives
  const [visited, setVisited] = useState<ReadonlySet<Tab>>(
    new Set(['flywire'])
  );

  const select = (t: Tab) => {
    setTab(t);
    setVisited((v) => (v.has(t) ? v : new Set(v).add(t)));
  };

  const pane = (t: Tab) => (t === tab ? '' : 'hidden');

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Visualisation</h1>
          <p className="text-base-content/60 mt-1 text-sm">
            Meta&apos;s universal-brain demos plus the FlyWire connectome.
          </p>
        </div>
        <div className="join">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`btn btn-sm join-item ${tab === id ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => select(id)}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
        <ConnectomeVis className={`absolute inset-0 ${pane('flywire')}`} />
        {visited.has('hero') && (
          <HeroConstellation className={`absolute inset-0 ${pane('hero')}`} />
        )}
        {visited.has('human') && (
          <UniversalBrain className={`absolute inset-0 ${pane('human')}`} />
        )}
        {visited.has('bench') && (
          <BrainBenchmarks className={`absolute inset-0 ${pane('bench')}`} />
        )}
      </div>
    </main>
  );
};

export default VisualisationTabs;
