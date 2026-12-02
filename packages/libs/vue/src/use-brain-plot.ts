import {
  onWatcherCleanup,
  shallowRef,
  toValue,
  watchEffect,
  type ComponentPublicInstance,
  type MaybeRefOrGetter,
  type ShallowRef,
} from 'vue';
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
  kind?: MaybeRefOrGetter<BrainPlotKind | undefined>;
  /** static options merged under the prepared ones */
  options?: MaybeRefOrGetter<Record<string, unknown> | undefined>;
  /** async data assembly — returns the full options object (plain value;
   *  function-typed so it can't double as a getter) */
  prepare?: (() => Promise<Record<string, unknown>>) | undefined;
  /** override the asset base (defaults to the module's own resolution) */
  assets?: MaybeRefOrGetter<AssetSource | undefined>;
  /** when true, mount immediately — skips the IntersectionObserver wait but
   *  still lazy-loads the module */
  active?: MaybeRefOrGetter<boolean | undefined>;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?: ((handle: PlotHandle | null) => void) | undefined;
}

export interface UseBrainPlotResult {
  /** bind to the lazy-mount (IntersectionObserver) target — template ref or
   *  function ref `(el) => …` */
  boxRef: (el: Element | ComponentPublicInstance | null) => void;
  /** bind to the element that owns the WebGL canvas */
  containerRef: (el: Element | ComponentPublicInstance | null) => void;
  /** true once the first frame has rendered */
  ready: ShallowRef<boolean>;
  /** set when prepare/render rejected */
  error: ShallowRef<string | null>;
  /** true when the container has scrolled near the viewport */
  visible: ShallowRef<boolean>;
}

/**
 * Mount a brain.three.js plot into a container element. The plot function
 * is lazy-imported from `@brain.three.js/core` so it stays out of the initial
 * bundle; `active` mounts immediately (e.g. a selected tab) while the
 * default path waits for the IntersectionObserver — each plot owns a
 * WebGL context and browsers cap live contexts (~16).
 */
export function useBrainPlot(
  opts: UseBrainPlotOptions = {}
): UseBrainPlotResult {
  let boxEl: HTMLElement | undefined;
  let containerEl: HTMLElement | undefined;
  const elVersion: ShallowRef<number> = shallowRef(0);
  const mod: ShallowRef<typeof import('@brain.three.js/core') | null> =
    shallowRef(null);
  const plotFn: ShallowRef<PlotFn | null> = shallowRef(null);
  const visible: ShallowRef<boolean> = shallowRef(false);
  const ready: ShallowRef<boolean> = shallowRef(false);
  const error: ShallowRef<string | null> = shallowRef(null);

  const asEl = (
    el: Element | ComponentPublicInstance | null
  ): HTMLElement | undefined => (el instanceof HTMLElement ? el : undefined);
  const boxRef = (el: Element | ComponentPublicInstance | null) => {
    boxEl = asEl(el);
    elVersion.value++;
  };
  const containerRef = (el: Element | ComponentPublicInstance | null) => {
    containerEl = asEl(el);
    elVersion.value++;
  };

  // lazy-load the module once — stays out of the initial bundle
  void import('@brain.three.js/core').then((m) => {
    mod.value = m;
  });

  // resolve the plot function whenever module or kind changes
  watchEffect(() => {
    const m = mod.value;
    if (!m) return;
    const kind = toValue(opts.kind) ?? 'cortical';
    plotFn.value = m[PLOT_FNS[kind]] as unknown as PlotFn;
  });

  // IntersectionObserver lazy-mount — skipped entirely when `active`
  watchEffect((onCleanup) => {
    elVersion.value; // re-run when refs attach
    if ((toValue(opts.active) ?? false) || visible.value) return;
    const el = boxEl ?? containerEl;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          visible.value = true;
          io.disconnect();
        }
      },
      { rootMargin: '400px' }
    );
    io.observe(el);
    onCleanup(() => io.disconnect());
  });

  // options/asset overrides are plain data; serialise for stable deps
  watchEffect((onCleanup) => {
    elVersion.value; // re-run when refs attach/detach
    const fn = plotFn.value;
    const container = containerEl;
    const isActive = toValue(opts.active) ?? false;
    const isVisible = visible.value;
    const optionsKey = JSON.stringify(toValue(opts.options) ?? null);
    const assetsKey = JSON.stringify(toValue(opts.assets) ?? null);
    if (!container || !fn || !(isVisible || isActive)) return;

    container.innerHTML = '';
    error.value = null;
    ready.value = false;

    let cancelled = false;
    let handle: PlotHandle | null = null;

    const run = async () => {
      const prepare = opts.prepare;
      const prepared = prepare ? await prepare() : {};
      if (cancelled) return null;
      const m = mod.value;
      const assets = toValue(opts.assets);
      const baseUrl = assets?.baseUrl ?? m?.defaultAssetBase();
      const mergedAssets: AssetSource = {
        ...(baseUrl ? { baseUrl } : {}),
        ...(assets?.manifest ? { manifest: assets.manifest } : {}),
      };
      const options = toValue(opts.options) ?? {};
      return fn(container, { ...options, ...prepared, assets: mergedAssets });
    };

    run()
      .then((h) => {
        if (cancelled || !h) {
          h?.dispose();
          return;
        }
        handle = h;
        ready.value = true;
        opts.onHandle?.(h);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          error.value = e instanceof Error ? e.message : String(e);
        }
      });

    onCleanup(() => {
      cancelled = true;
      handle?.dispose();
      opts.onHandle?.(null);
    });
    // optionsKey/assetsKey exist purely as tracked deps — reading them
    // inside the effect re-runs it when serialized options change
  });

  return { boxRef, containerRef, ready, error, visible };
}
