'use client';

import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { PiChartBar } from 'react-icons/pi';

// Meta's benchmark data (vendored data.js): DATA.board[device] =
// [[model, score], ...] — held-out brain-activity prediction scores.

const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
const DATA_URL = `${BASE}/vendor/hero/data.js`;

const DEVS: { id: string; name: string; color: string }[] = [
  { id: 'eeg', name: 'EEG', color: '#1877F2' },
  { id: 'meg', name: 'MEG', color: '#0EAC96' },
  { id: 'ieeg', name: 'iEEG', color: '#5A24C7' },
  { id: 'fmri', name: 'fMRI', color: '#E42C97' },
  { id: 'fnirs', name: 'fNIRS', color: '#F0701A' },
];

type Board = Record<string, [string, number][]>;

const BrainBenchmarks: FC<{ className?: string }> = ({ className }) => {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const src = await (await fetch(DATA_URL)).text();
        // data.js is `const DATA = {...};` — evaluate and pull it out
        const data = new Function(`${src}\nreturn DATA;`)() as {
          board: Board;
        };
        if (!dead) setBoard(data.board);
      } catch (e) {
        if (!dead) setError(String(e));
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  const max = board
    ? Math.max(...Object.values(board).flatMap((rows) => rows.map((r) => r[1])))
    : 1;

  return (
    <div className={className ?? 'absolute inset-0'}>
      <div className="absolute inset-0 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 flex items-center gap-2">
            <PiChartBar className="text-primary h-4 w-4" />
            <h2 className="text-sm font-semibold tracking-wide uppercase">
              Held-out prediction scores
            </h2>
          </div>
          {!board && !error && (
            <div className="flex justify-center py-16">
              <span className="loading loading-spinner loading-lg text-primary" />
            </div>
          )}
          {error && <p className="text-error text-sm">{error}</p>}
          {board && (
            <div className="space-y-5">
              {DEVS.filter((d) => board[d.id]).map((d) => (
                <div key={d.id}>
                  <div className="mb-1.5 flex items-baseline gap-2">
                    <span
                      className="text-xs font-bold"
                      style={{ color: d.color }}>
                      {d.name}
                    </span>
                    <span className="text-base-content/40 text-[10px]">
                      % variance explained
                    </span>
                  </div>
                  <div className="space-y-1">
                    {board[d.id].map(([model, score]) => {
                      const ours = model === 'Universal Brain Model';
                      return (
                        <div key={model} className="flex items-center gap-2">
                          <span
                            className={`w-36 truncate text-right text-[11px] ${ours ? 'text-base-content font-medium' : 'text-base-content/50'}`}>
                            {model}
                          </span>
                          <div className="bg-base-300 h-4 flex-1 overflow-hidden rounded-sm">
                            <div
                              className="h-full rounded-sm"
                              style={{
                                width: `${(score / max) * 100}%`,
                                background: ours ? d.color : 'currentColor',
                                opacity: ours ? 1 : 0.25,
                              }}
                            />
                          </div>
                          <span
                            className={`w-10 text-[11px] tabular-nums ${ours ? 'font-semibold' : 'text-base-content/50'}`}>
                            {score.toFixed(1)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              <p className="text-base-content/40 pt-2 text-[10px]">
                Source: Meta universal-brain benchmark (data.js) — error in
                predicting hidden brain activity on held-out recordings.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BrainBenchmarks;
