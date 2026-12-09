'use client';

import { useState } from 'react';
import type { FC } from 'react';
import BrainCanvas from '@/components/organisms/BrainCanvas';
import NeuronExplorer from '@/components/organisms/NeuronExplorer';
import { PiAtom, PiBrain } from 'react-icons/pi';

const ExplorerClient: FC = () => {
  const [mode, setMode] = useState<'particles' | 'neurons'>('neurons');

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col px-5 pt-6 pb-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Neuron explorer</h1>
          <p className="text-base-content/60 mt-1 text-sm">
            Real FlyWire connectome data — 139k proofread neurons, synapse-level
            geometry from the whole-brain connectome (Zenodo 10676866).
          </p>
        </div>
        <div className="join">
          <button
            className={`btn btn-sm join-item ${mode === 'neurons' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode('neurons')}>
            <PiBrain className="h-4 w-4" /> Neurons
          </button>
          <button
            className={`btn btn-sm join-item ${mode === 'particles' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode('particles')}>
            <PiAtom className="h-4 w-4" /> Particles
          </button>
        </div>
      </div>

      <div className="border-base-300 bg-base-100 relative min-h-[560px] flex-1 overflow-hidden rounded-2xl border">
        {mode === 'neurons' ? (
          <NeuronExplorer className="absolute inset-0" />
        ) : (
          <BrainCanvas className="absolute inset-0 h-full w-full" />
        )}
      </div>
    </main>
  );
};

export default ExplorerClient;
