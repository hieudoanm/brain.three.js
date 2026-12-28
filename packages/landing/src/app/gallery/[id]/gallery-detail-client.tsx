'use client';

import { useState } from 'react';
import type { FC } from 'react';
import Link from 'next/link';
import { PiArrowLeft, PiBrain, PiDownloadSimple } from 'react-icons/pi';
import type { PlotHandle } from '@brain.three.js/core';
import { BrainPlot } from '@/components/molecules/BrainPlot';
import { findGalleryEntry } from '@/lib/demo-plots';

const PLOT_SIZE = { width: 960, height: 540 };

const KIND_LABEL: Record<string, string> = {
  brain: 'plotBrain',
};

const GalleryDetailClient: FC<{ id: string }> = ({ id }) => {
  const [handle, setHandle] = useState<PlotHandle | null>(null);
  const [saving, setSaving] = useState(false);
  const entry = findGalleryEntry(id);

  const download = async () => {
    if (!handle || !entry) return;
    setSaving(true);
    try {
      const url = await handle.toPNG();
      const a = document.createElement('a');
      a.href = url;
      a.download = `${entry.id}.png`;
      a.click();
    } finally {
      setSaving(false);
    }
  };

  if (!entry) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-16">
        <div className="border-base-300 bg-base-100 rounded-box border p-8 text-center">
          <PiBrain className="text-base-content/30 mx-auto h-12 w-12" />
          <h1 className="text-base-content mt-4 text-2xl font-bold">
            Example not found
          </h1>
          <p className="text-base-content/60 mt-2">
            No gallery example exists for{' '}
            <code className="font-mono text-sm">{id}</code>.
          </p>
          <Link href="/gallery/" className="btn btn-primary btn-sm mt-5">
            Back to gallery
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:py-14">
      <Link
        href="/gallery/"
        className="text-base-content/60 hover:text-primary inline-flex w-fit items-center gap-1.5 text-sm font-medium transition-colors">
        <PiArrowLeft className="h-4 w-4" />
        Back to gallery
      </Link>

      <div className="mt-6 flex flex-col gap-4">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
              {KIND_LABEL[entry.kind]}
            </span>
            {entry.tags.map((tag) => (
              <span
                key={tag}
                className="bg-base-300 text-base-content/60 rounded-full px-2.5 py-0.5 text-xs">
                {tag}
              </span>
            ))}
          </div>
          <h1 className="text-base-content m-0 max-w-3xl text-3xl font-bold tracking-normal text-balance">
            {entry.title}
          </h1>
          <p className="text-base-content/60 m-0 mt-3 max-w-3xl text-base leading-relaxed">
            {entry.blurb}
          </p>
        </div>
        <code className="bg-base-200 text-base-content/80 block overflow-x-auto rounded-lg px-3 py-2 font-mono text-xs whitespace-nowrap">
          {entry.call}
        </code>
      </div>

      <section
        aria-label={`${entry.title} interactive visualization`}
        className="border-base-300 bg-base-100 rounded-box mt-8 border shadow-sm">
        <div className="border-base-300 bg-base-200 rounded-box relative m-3 border sm:m-4">
          <div className="overflow-x-auto p-2">
            <BrainPlot
              kind={entry.kind}
              options={{ ...(entry.options ?? {}), size: PLOT_SIZE }}
              prepare={entry.prepare}
              onHandle={setHandle}
              rotatable
              active
              className="block w-full"
              style={{
                display: 'block',
                minWidth: PLOT_SIZE.width,
                minHeight: PLOT_SIZE.height,
              }}
            />
          </div>
          <button
            type="button"
            onClick={download}
            disabled={!handle || saving}
            className="btn btn-sm btn-outline bg-base-100/80 absolute top-4 right-4 backdrop-blur-sm">
            <PiDownloadSimple className="h-4 w-4" />
            {saving ? 'Rendering…' : 'PNG'}
          </button>
        </div>
        <div className="text-base-content/50 flex flex-wrap items-center justify-between gap-3 px-5 pb-5 text-sm">
          <span>
            Use the arrow buttons, or focus the plot and use the arrow keys, to
            orbit the camera without rebuilding the anatomical geometry. Press
            Home or 0 to reset.
          </span>
          <Link
            href="/docs/plots/core/brain/"
            className="text-primary hover:underline">
            plotBrain documentation
          </Link>
        </div>
      </section>
    </main>
  );
};

export default GalleryDetailClient;
