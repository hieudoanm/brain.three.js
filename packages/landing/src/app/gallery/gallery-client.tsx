'use client';

import { useState } from 'react';
import type { FC } from 'react';
import Link from 'next/link';
import { PiBrain, PiDownloadSimple } from 'react-icons/pi';
import type { PlotHandle } from '@brain.three.js/core';
import SectionHead from '@/components/molecules/SectionHead';
import { BrainPlot } from '@/components/molecules/BrainPlot';
import { GALLERY_PLOTS } from '@/lib/demo-plots';

const PLOT_SIZE = { width: 960, height: 540 };

const KIND_LABEL: Record<string, string> = {
  cortical: 'plotCortical',
  vertexwise: 'plotVertexwise',
  subcortical: 'plotSubcortical',
  connectome: 'plotConnectome',
  tracts: 'plotTracts',
  voxelwise: 'plotVoxelwise',
};

interface GalleryPanelProps {
  entry: (typeof GALLERY_PLOTS)[number];
  active: boolean;
}

const GalleryPanel: FC<GalleryPanelProps> = ({ entry, active }) => {
  const [handle, setHandle] = useState<PlotHandle | null>(null);
  const [saving, setSaving] = useState(false);

  const download = async () => {
    if (!handle) return;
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

  return (
    <article
      id={entry.id}
      hidden={!active}
      className="border-base-300 bg-base-100 rounded-box scroll-mt-20 border">
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
              {KIND_LABEL[entry.kind]}
            </span>
            {entry.tags.map((t) => (
              <span
                key={t}
                className="bg-base-300 text-base-content/60 rounded-full px-2.5 py-0.5 text-xs">
                {t}
              </span>
            ))}
          </div>
          <h2 className="text-base-content m-0 text-xl font-bold">
            {entry.title}
          </h2>
          <p className="text-base-content/60 m-0 mt-1 text-sm">{entry.blurb}</p>
          <code className="bg-base-200 text-base-content/80 mt-3 block overflow-x-auto rounded-lg px-3 py-2 font-mono text-xs whitespace-nowrap">
            {entry.call}
          </code>
        </div>
        <div className="border-base-300 bg-base-200 rounded-box relative border">
          <div className="overflow-x-auto p-2">
            <BrainPlot
              kind={entry.kind}
              options={{ ...(entry.options ?? {}), size: PLOT_SIZE }}
              prepare={entry.prepare}
              onHandle={setHandle}
              // stay mounted once loaded so tab switches are instant (cache)
              active={active || handle !== null}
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
      </div>
    </article>
  );
};

const GalleryClient: FC = () => {
  const [active, setActive] = useState(0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-16">
      <SectionHead
        title="Gallery"
        description={
          <>
            Every visualisation brain.three.js can render — all six plot
            functions, live in WebGL. Pick a plot below; each one loads on first
            click and stays cached for instant switching.
          </>
        }
      />
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <label
          htmlFor="gallery-plot"
          className="text-base-content/60 text-sm font-medium">
          Plot
        </label>
        <select
          id="gallery-plot"
          value={active}
          onChange={(e) => setActive(Number(e.target.value))}
          className="select select-bordered w-full max-w-md">
          {Object.entries(KIND_LABEL).map(([kind, fn]) => {
            const entries = GALLERY_PLOTS.map((entry, i) => ({
              entry,
              i,
            })).filter(({ entry }) => entry.kind === kind);
            if (entries.length === 0) return null;
            return (
              <optgroup key={kind} label={fn}>
                {entries.map(({ entry, i }) => (
                  <option key={entry.id} value={i}>
                    {entry.title}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        <span className="text-base-content/40 text-sm">
          {GALLERY_PLOTS.length} examples
        </span>
      </div>
      <div className="mt-6 flex w-full flex-col gap-10">
        {GALLERY_PLOTS.map((entry, i) => (
          <GalleryPanel key={entry.id} entry={entry} active={i === active} />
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
};

export default GalleryClient;
