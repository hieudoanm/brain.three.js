'use client';

import type { FC } from 'react';
import Link from 'next/link';
import type { IconType } from 'react-icons';
import {
  PiArrowRight,
  PiBrain,
  PiBroadcast,
  PiChartLine,
  PiCube,
  PiMagnet,
  PiPulse,
  PiShareNetwork,
  PiWaveform,
} from 'react-icons/pi';
import SectionHead from '@/components/molecules/SectionHead';
import { GALLERY_PLOTS, type GalleryEntry } from '@/lib/demo-plots';

const KIND_LABEL: Record<string, string> = {
  brain: 'plotBrain',
};

const ENTRY_ICON: Record<string, IconType> = {
  'whole-brain-atlas': PiBrain,
  'cortical-region-data': PiChartLine,
  'subcortical-structures': PiCube,
  'connectome-network': PiShareNetwork,
  'eeg-scalp-electrodes': PiPulse,
  'meg-sensor-orientations': PiMagnet,
  'fmri-activation-points': PiWaveform,
  'fnirs-channels': PiBroadcast,
};

const ExampleCard: FC<{ entry: GalleryEntry }> = ({ entry }) => {
  const Icon = ENTRY_ICON[entry.id] ?? PiBrain;
  return (
    <Link
      href={`/gallery/${entry.id}/`}
      aria-label={`Open example: ${entry.title}`}
      className="group border-base-300 bg-base-100 rounded-box hover:border-primary focus-visible:outline-primary flex h-full flex-col overflow-hidden border shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2">
      <div className="from-primary/15 via-secondary/10 to-base-200 relative flex h-32 items-center justify-center overflow-hidden bg-gradient-to-br">
        <div className="bg-primary/10 absolute h-28 w-28 rounded-full blur-2xl transition-transform duration-300 group-hover:scale-125" />
        <Icon className="text-primary relative h-14 w-14 transition-transform duration-300 group-hover:scale-110" />
        <span className="bg-base-100/80 text-primary absolute top-3 left-3 rounded-full px-2.5 py-1 font-mono text-xs font-semibold backdrop-blur-sm">
          {KIND_LABEL[entry.kind]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h2 className="text-base-content group-hover:text-primary m-0 text-lg leading-snug font-bold transition-colors">
            {entry.title}
          </h2>
          <p className="text-base-content/60 m-0 mt-2 text-sm leading-relaxed">
            {entry.blurb}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {entry.tags.map((tag) => (
            <span
              key={tag}
              className="bg-base-300 text-base-content/60 rounded-full px-2 py-0.5 text-xs">
              {tag}
            </span>
          ))}
        </div>
        <div className="text-primary mt-auto flex items-center gap-1.5 pt-1 text-sm font-semibold">
          Open example
          <PiArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
};

const GalleryClient: FC = () => (
  <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-16">
    <SectionHead
      title="Gallery"
      description={
        <>
          Browse examples of the consolidated reference-derived brain.glb —
          detailed anatomy, region-wise data, connectomes, and
          EEG/MEG/fMRI/fNIRS overlays. Open a card for the live interactive
          visualization.
        </>
      }
    />
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {GALLERY_PLOTS.map((entry) => (
        <ExampleCard key={entry.id} entry={entry} />
      ))}
    </div>
    <p className="text-base-content/50 mt-10 flex items-center gap-2 text-sm">
      <PiBrain className="h-4 w-4" />
      Looking for API details? See the{' '}
      <Link href="/docs/" className="text-primary hover:underline">
        documentation
      </Link>
      .
    </p>
  </main>
);

export default GalleryClient;
