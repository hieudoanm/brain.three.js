'use client';

import { useEffect, useRef, useState } from 'react';
import type { FC } from 'react';
import { PiBrain } from 'react-icons/pi';

// Meta's universal-brain renderer (vendored verbatim in public/vendor/brain3d/).
// brain3d.js is raw WebGL, not three.js — it exposes window.Brain3D.mount()
// which lazy-loads mesh.js/maps.js data and handles orbit/fade itself.

const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
const SCRIPT_SRC = `${BASE}/vendor/brain3d/brain3d.js`;

interface Brain3DRow {
  device: string;
  task: string;
  name: string;
  kind: string;
  colour: string;
  view: [number, number];
}

interface Brain3DInstance {
  destroy: () => void;
  setSpec: (s: { row?: number }) => void;
}

declare global {
  interface Window {
    Brain3D?: {
      mount: (
        container: HTMLElement,
        spec?: { row?: number }
      ) => Brain3DInstance;
      rows?: Brain3DRow[];
    };
    __BRAIN3D_DATA?: string[];
  }
}

// mirrors BRAIN3D.rows order in maps.js — needed for the selector before
// the data scripts finish loading
const ROWS: { device: string; name: string; colour: string }[] = [
  { device: 'MEG', name: 'Images', colour: '#2BB6A3' },
  { device: 'MEG', name: 'Speech', colour: '#2BB6A3' },
  { device: 'MEG', name: 'Movements', colour: '#2BB6A3' },
  { device: 'fMRI', name: 'Images', colour: '#E745A3' },
  { device: 'fMRI', name: 'Words', colour: '#E745A3' },
  { device: 'fMRI', name: 'Movements', colour: '#E745A3' },
  { device: 'EEG', name: 'Images', colour: '#3487F4' },
  { device: 'EEG', name: 'Speech', colour: '#3487F4' },
  { device: 'EEG', name: 'Movements', colour: '#3487F4' },
  { device: 'iEEG', name: 'Images', colour: '#6E3ECE' },
  { device: 'iEEG', name: 'Words', colour: '#6E3ECE' },
  { device: 'iEEG', name: 'Movements', colour: '#6E3ECE' },
];

let scriptPromise: Promise<void> | null = null;
function loadBrain3D(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Brain3D) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('failed to load brain3d.js'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

const UniversalBrain: FC<{ className?: string }> = ({ className }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const instRef = useRef<Brain3DInstance | null>(null);
  const [row, setRow] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let dead = false;
    let inst: Brain3DInstance | null = null;

    (async () => {
      try {
        // must be set before brain3d.js evaluates — DATA_SRC is captured then
        window.__BRAIN3D_DATA = [
          `${BASE}/vendor/brain3d/mesh.js`,
          `${BASE}/vendor/brain3d/maps.js`,
        ];
        await loadBrain3D();
        if (dead || !window.Brain3D) return;
        inst = window.Brain3D.mount(el, { row: 0 });
        instRef.current = inst;
      } catch (e) {
        if (!dead) setError(String(e));
      }
    })();

    return () => {
      dead = true;
      inst?.destroy();
      instRef.current = null;
    };
  }, []);

  useEffect(() => {
    instRef.current?.setSpec({ row });
  }, [row]);

  return (
    <div
      ref={hostRef}
      className={`brain3d-host ${className ?? 'absolute inset-0'}`}>
      {error && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="text-error text-sm">{error}</p>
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

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
        <select
          id="brain3d-row"
          className="select select-bordered select-xs bg-base-100/85 w-56 shadow backdrop-blur"
          value={row}
          onChange={(e) => setRow(Number(e.target.value))}
          aria-label="Brain data row">
          {ROWS.map((r, i) => (
            <option key={i} value={i}>
              {r.device} · {r.name}
            </option>
          ))}
        </select>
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
