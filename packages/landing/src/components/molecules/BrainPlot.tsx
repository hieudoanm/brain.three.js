'use client';

import { useCallback, useState } from 'react';
import {
  PiArrowClockwise,
  PiArrowDown,
  PiArrowLeft,
  PiArrowRight,
  PiArrowUp,
  PiBrain,
} from 'react-icons/pi';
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
  /** show arrow-button camera orbit controls and enable focused arrow-key rotation */
  rotatable?: boolean;
  /** degrees orbited per arrow-button click or key press */
  rotationStep?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function BrainPlot({
  kind = 'brain',
  options,
  prepare,
  assets,
  onHandle,
  active,
  fit,
  rotatable = false,
  rotationStep = 15,
  className,
  style,
}: BrainPlotProps) {
  const [plotHandle, setPlotHandle] = useState<PlotHandle | null>(null);
  const mergedAssets: AssetSource = {
    ...assets,
    baseUrl: assets?.baseUrl ?? moduleAssetBase(),
  };
  const receiveHandle = useCallback(
    (handle: PlotHandle | null) => {
      setPlotHandle(handle);
      onHandle?.(handle);
    },
    [onHandle]
  );

  const { boxRef, containerRef, ready, error, visible } = useBrainPlot({
    kind,
    options,
    prepare,
    assets: mergedAssets,
    active,
    onHandle: receiveHandle,
  });

  const canRotate = Boolean(plotHandle?.rotate && plotHandle?.setRotation);
  const rotate = (delta: { yaw?: number; pitch?: number; roll?: number }) => {
    plotHandle?.rotate?.(delta);
  };
  const resetRotation = () => {
    plotHandle?.setRotation?.({ yaw: 0, pitch: 0, roll: 0 });
  };
  const rotateWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      !rotatable ||
      !canRotate ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }

    const delta =
      event.key === 'ArrowLeft'
        ? { yaw: -rotationStep }
        : event.key === 'ArrowRight'
          ? { yaw: rotationStep }
          : event.key === 'ArrowUp'
            ? { pitch: rotationStep }
            : event.key === 'ArrowDown'
              ? { pitch: -rotationStep }
              : null;

    if (delta) {
      event.preventDefault();
      rotate(delta);
    } else if (event.key === 'Home' || event.key === '0') {
      event.preventDefault();
      resetRotation();
    }
  };
  const controlButton =
    'btn btn-xs btn-ghost text-base-content/80 h-7 min-h-7 w-7 rounded-md p-0';

  return (
    <div
      ref={boxRef}
      className={
        rotatable
          ? `${className ?? ''} focus-visible:outline-primary rounded-md focus-visible:outline-2 focus-visible:outline-offset-2`
          : className
      }
      role={rotatable ? 'group' : undefined}
      aria-label={
        rotatable ? 'Interactive brain plot rotation area' : undefined
      }
      tabIndex={rotatable ? 0 : undefined}
      onKeyDown={rotateWithKeyboard}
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
      {rotatable && (
        <div
          className="bg-base-100/80 border-base-300 absolute bottom-3 left-3 z-10 grid grid-cols-3 gap-1 rounded-xl border p-1 shadow-sm backdrop-blur-sm"
          aria-label="Rotate brain plot">
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Rotate up"
            title="Rotate up"
            disabled={!canRotate}
            onClick={() => rotate({ pitch: rotationStep })}
            className={controlButton}>
            <PiArrowUp className="h-3.5 w-3.5" />
          </button>
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Rotate left"
            title="Rotate left"
            disabled={!canRotate}
            onClick={() => rotate({ yaw: -rotationStep })}
            className={controlButton}>
            <PiArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset rotation"
            title="Reset rotation"
            disabled={!canRotate}
            onClick={resetRotation}
            className={controlButton}>
            <PiArrowClockwise className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Rotate right"
            title="Rotate right"
            disabled={!canRotate}
            onClick={() => rotate({ yaw: rotationStep })}
            className={controlButton}>
            <PiArrowRight className="h-3.5 w-3.5" />
          </button>
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Rotate down"
            title="Rotate down"
            disabled={!canRotate}
            onClick={() => rotate({ pitch: -rotationStep })}
            className={controlButton}>
            <PiArrowDown className="h-3.5 w-3.5" />
          </button>
          <span aria-hidden="true" />
        </div>
      )}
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
