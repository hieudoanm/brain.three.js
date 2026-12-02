'use client';

import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { PiBrain } from 'react-icons/pi';
import { loadBrains } from '@/lib/meta/load.js';
import BrainsGrid from '@/components/meta/brains/grid.jsx';

// Meta's brain3d viewers, ported to three.js (src/components/meta/brains/) —
// device tabs (MEG/fMRI/EEG/iEEG) × task viewers, replacing the vendored
// brain3d.js raw-WebGL mount.

const UniversalBrain: FC<{ className?: string }> = ({ className }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    loadBrains()
      .then(() => !dead && setReady(true))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  return (
    <div className={className ?? 'absolute inset-0'}>
      {ready && (
        <div className="absolute inset-0 overflow-y-auto p-4 sm:p-6">
          <BrainsGrid />
        </div>
      )}

      <div
        id="brain3d-title"
        className="card border-base-300 bg-base-100/85 absolute top-3 left-3 rounded-xl border px-3 py-2 shadow backdrop-blur">
        <div className="flex items-center gap-2">
          <PiBrain className="text-primary h-4 w-4" />
          <span className="text-xs font-semibold tracking-wide uppercase">
            Universal brain
          </span>
        </div>
        <p className="text-base-content/60 mt-0.5 text-[11px]">
          cortical surface · region activation · sensor arrays
        </p>
      </div>

      <div
        id="brain3d-hint"
        className="text-base-content/40 absolute right-3 bottom-3 text-[10px]">
        drag to rotate
      </div>
    </div>
  );
};

export default UniversalBrain;
