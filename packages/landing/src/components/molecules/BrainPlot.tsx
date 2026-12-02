'use client';

import { PiBrain } from 'react-icons/pi';
import { useBrainPlot, type BrainPlotKind } from '@brain.three.js/react';
import type { AssetSource, PlotHandle } from '@brain.three.js/core';
import { moduleAssetBase } from '@/lib/site';

export type { BrainPlotKind as PlotKind };

export interface BrainPlotProps {
  kind?: BrainPlotKind;
  /** static options merged under the prepared ones */
  options?: Record<string, unknown>;
  /** async data assembly — returns the full options object */
  prepare?: () => Promise<Record<string, unknown>>;
  /** override the synced public/assets base (defaults to <basePath>/assets/) */
  assets?: AssetSource;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?: (handle: PlotHandle | null) => void;
  /** when true, mount immediately (e.g. active tab) — skips the
   *  IntersectionObserver wait but still lazy-loads the module */
  active?: boolean;
  /** scale the canvas to the container width instead of fixed px size */
  fit?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function BrainPlot({
  kind = 'cortical',
  options,
  prepare,
  assets,
  onHandle,
  active,
  fit,
  className,
  style,
}: BrainPlotProps) {
  const mergedAssets: AssetSource = {
    ...assets,
    baseUrl: assets?.baseUrl ?? moduleAssetBase(),
  };

  const { boxRef, containerRef, ready, error, visible } = useBrainPlot({
    kind,
    options,
    prepare,
    assets: mergedAssets,
    active,
    onHandle,
  });

  return (
    <div
      ref={boxRef}
      className={className}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        ...style,
      }}>
      {/* inner div owns the WebGL canvas + colorbar strip — childless of React
          nodes so innerHTML='' is safe; auto height lets the strip fit.
          Column flex centers the fixed-width canvas without breaking
          horizontal scroll on narrow containers. */}
      <div
        ref={containerRef}
        className={fit ? 'brain-plot-fit' : undefined}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'safe center',
        }}
      />
      {(visible || active) && !ready && !error && (
        <div className="bg-base-300/70 rounded-box absolute inset-0 flex flex-col items-center justify-center gap-3">
          <PiBrain className="text-base-content/30 h-10 w-10 animate-pulse" />
          <span className="text-base-content/40 text-sm">Rendering plot…</span>
        </div>
      )}
      {error && (
        <div className="text-error absolute inset-0 flex items-center justify-center p-4 text-center text-sm">
          Failed to render plot: {error}
        </div>
      )}
    </div>
  );
}
