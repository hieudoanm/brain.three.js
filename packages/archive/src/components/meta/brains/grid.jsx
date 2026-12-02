'use client';

import { useMemo, useState } from 'react';
import BrainViewer from './component.jsx';
import { getBrain3D } from '@/lib/meta/decode.js';

const DEVICE_LABEL = {
  meg: 'MEG',
  fmri: 'fMRI',
  eeg: 'EEG',
  ieeg: 'iEEG',
};

export default function BrainsGrid() {
  const rows = getBrain3D()?.rows || [];
  const devices = useMemo(() => {
    const map = new Map();
    rows.forEach((r, i) => {
      if (!map.has(r.device)) map.set(r.device, []);
      map.get(r.device).push(i);
    });
    return [...map.entries()];
  }, [rows]);
  const [device, setDevice] = useState(devices[0]?.[0]);
  const indices = devices.find(([d]) => d === device)?.[1] || [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex flex-wrap gap-2">
        {devices.map(([d]) => (
          <button
            key={d}
            className={`btn btn-sm ${d === device ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setDevice(d)}>
            {DEVICE_LABEL[d] || d}
          </button>
        ))}
      </div>
      <div className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3 overflow-y-auto pr-1">
        {indices.map((i) => (
          <figure key={i} className="brain-card m-0">
            <BrainViewer index={i} />
          </figure>
        ))}
      </div>
    </div>
  );
}
