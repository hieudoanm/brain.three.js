import { useEffect, useRef, useState } from 'react';
import type { AssetSource, PlotHandle } from '@brain.three.js/core';

export type BrainPlotKind =
  | 'cortical'
  | 'vertexwise'
  | 'subcortical'
  | 'connectome'
  | 'tracts'
  | 'voxelwise';

type PlotFn = (
  container: HTMLElement,
  options: Record<string, unknown>
) => Promise<PlotHandle>;

const PLOT_FNS: Record<
  BrainPlotKind,
  keyof Pick<
    typeof import('@brain.three.js/core'),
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

export interface UseBrainPlotOptions {
  kind?: BrainPlotKind;
  /** static options merged under the prepared ones */
  options?: Record<string, unknown>;
  /** async data assembly — returns the full options object */
  prepare?: () => Promise<Record<string, unknown>>;
  /** override the asset base (defaults to the module's own resolution) */
  assets?: AssetSource;
  /** when true, mount immediately — skips the IntersectionObserver wait but
   *  still lazy-loads the module */
  active?: boolean | undefined;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?: (handle: PlotHandle | null) => void;
}

export interface UseBrainPlotResult {
  /** observe this for lazy-mount (IntersectionObserver target) */
  boxRef: React.RefObject<HTMLDivElement | null>;
  /** attach to the element that owns the WebGL canvas */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** true once the first frame has rendered */
  ready: boolean;
  /** set when prepare/render rejected */
  error: string | null;
  /** true when the container has scrolled near the viewport */
  visible: boolean;
}

/**
 * Mount a brain.three.js plot into a container element. The plot function
 * is lazy-imported from `@brain.three.js/core` so it stays out of the initial
 * bundle; `active` mounts immediately (e.g. a selected tab) while the
 * default path waits for the IntersectionObserver — each plot owns a
 * WebGL context and browsers cap live contexts (~16).
 */
export function useBrainPlot({
  kind = 'cortical',
  options,
  prepare,
  assets,
  active,
  onHandle,
}: UseBrainPlotOptions = {}): UseBrainPlotResult {
  const boxRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const modRef = useRef<typeof import('@brain.three.js/core') | null>(null);
  const [plotFn, setPlotFn] = useState<PlotFn | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (active) return;
    const el = boxRef.current ?? containerRef.current;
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
    import('@brain.three.js/core').then((mod) => {
      if (cancelled) return;
      modRef.current = mod;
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
    const container = containerRef.current;
    if (!container || !plotFn || !(visible || active)) return;
    container.innerHTML = '';
    setError(null);
    setReady(false);

    let cancelled = false;
    let handle: PlotHandle | null = null;

    const run = async () => {
      const prepared = prepare ? await prepare() : {};
      if (cancelled) return null;
      const mod = modRef.current;
      const baseUrl = assets?.baseUrl ?? mod?.defaultAssetBase();
      const mergedAssets: AssetSource = {
        ...(baseUrl ? { baseUrl } : {}),
        ...(assets?.manifest ? { manifest: assets.manifest } : {}),
      };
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

  return { boxRef, containerRef, ready, error, visible };
}
