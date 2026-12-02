'use client';

import { useEffect, useRef, useState } from 'react';
import { PiBrain } from 'react-icons/pi';
import type { AssetSource, PlotHandle } from 'brain.three.js';
import { moduleAssetBase } from '@/lib/site';
import type { PlotKind } from '@/lib/demo-plots';

const PLOT_FNS: Record<
  PlotKind,
  keyof Pick<
    typeof import('brain.three.js'),
    | 'plotCortical'
    | 'plotVertexwise'
    | 'plotSubcortical'
    | 'plotConnectome'
    | 'plotTracts'
    | 'plotVoxelwise'
  >
> = {
  cortical: 'plotCortical',
  vertexwise: 'plotVertexwise',
  subcortical: 'plotSubcortical',
  connectome: 'plotConnectome',
  tracts: 'plotTracts',
  voxelwise: 'plotVoxelwise',
};

type PlotFn = (
  container: HTMLElement,
  options: Record<string, unknown>
) => Promise<PlotHandle>;

export interface BrainPlotProps {
  kind?: PlotKind;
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
  const ref = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [plotFn, setPlotFn] = useState<PlotFn | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `active` mounts immediately (tab already on screen); otherwise mount
  // only once the container scrolls near the viewport — each plot owns a
  // WebGL context and browsers cap live contexts (~16)
  useEffect(() => {
    if (active) return; // mounted via the `active` path, no observer needed
    const el = boxRef.current ?? ref.current;
    if (!el || visible) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '400px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, active]);

  useEffect(() => {
    let cancelled = false;
    import('brain.three.js').then((mod) => {
      if (cancelled) return;
      // wrap in an arrow — setState treats a bare function as an updater
      setPlotFn(
        () =>
          mod[PLOT_FNS[kind]] as unknown as (
            c: HTMLElement,
            o: Record<string, unknown>
          ) => Promise<PlotHandle>
      );
    });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  const optionsKey = JSON.stringify(options ?? null);
  const assetsKey = JSON.stringify(assets ?? null);
  const onHandleRef = useRef(onHandle);
  useEffect(() => {
    onHandleRef.current = onHandle;
  }, [onHandle]);

  useEffect(() => {
    if (!ref.current || !plotFn || !(visible || active)) return;
    const container = ref.current;
    container.innerHTML = '';
    setError(null);
    setReady(false);

    let cancelled = false;
    let handle: PlotHandle | null = null;

    const mergedAssets: AssetSource = {
      baseUrl: assets?.baseUrl ?? moduleAssetBase(),
      ...(assets?.manifest ? { manifest: assets.manifest } : {}),
    };

    const run = async () => {
      const prepared = prepare ? await prepare() : {};
      if (cancelled) return;
      return plotFn(container, {
        ...(options ?? {}),
        ...prepared,
        assets: mergedAssets,
      });
    };

    run()
      .then((h) => {
        if (cancelled || !h) {
          h?.dispose();
          return;
        }
        handle = h;
        setReady(true);
        onHandleRef.current?.(h);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      });

    return () => {
      cancelled = true;
      handle?.dispose();
      onHandleRef.current?.(null);
    };
    // options/asset overrides are plain data; serialise for stable deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotFn, visible, active, kind, optionsKey, assetsKey]);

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
        ref={ref}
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
