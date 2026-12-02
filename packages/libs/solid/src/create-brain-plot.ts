import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  untrack,
  type Accessor,
} from 'solid-js';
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

/** value or reactive accessor — component props are passed as getters */
export type MaybeAccessor<T> = T | Accessor<T>;

const acc = <T>(v: MaybeAccessor<T> | undefined): T | undefined =>
  typeof v === 'function' ? (v as Accessor<T>)() : v;

/** Solid `ref` callback — attach to the element that owns each role */
export type BrainPlotRef = (el: HTMLElement) => void;

export interface CreateBrainPlotOptions {
  kind?: MaybeAccessor<BrainPlotKind | undefined>;
  /** static options merged under the prepared ones */
  options?: MaybeAccessor<Record<string, unknown> | undefined>;
  /** async data assembly — returns the full options object (plain value;
   *  function-typed so it can't double as an accessor) */
  prepare?: (() => Promise<Record<string, unknown>>) | undefined;
  /** override the asset base (defaults to the module's own resolution) */
  assets?: MaybeAccessor<AssetSource | undefined>;
  /** when true, mount immediately — skips the IntersectionObserver wait but
   *  still lazy-loads the module */
  active?: MaybeAccessor<boolean | undefined>;
  /** called with the live PlotHandle once rendered, null on dispose
   *  (plain value — function-typed) */
  onHandle?: ((handle: PlotHandle | null) => void) | undefined;
}

export interface CreateBrainPlotResult {
  /** ref callback for the lazy-mount (IntersectionObserver) target */
  boxRef: BrainPlotRef;
  /** ref callback for the element that owns the WebGL canvas */
  containerRef: BrainPlotRef;
  /** true once the first frame has rendered */
  ready: Accessor<boolean>;
  /** set when prepare/render rejected */
  error: Accessor<string | null>;
  /** true when the container has scrolled near the viewport */
  visible: Accessor<boolean>;
}

/**
 * Mount a brain.three.js plot into a container element. The plot function
 * is lazy-imported from `@brain.three.js/core` so it stays out of the initial
 * bundle; `active` mounts immediately (e.g. a selected tab) while the
 * default path waits for the IntersectionObserver — each plot owns a
 * WebGL context and browsers cap live contexts (~16).
 */
export function createBrainPlot(
  opts: CreateBrainPlotOptions = {}
): CreateBrainPlotResult {
  let boxEl: HTMLElement | undefined;
  let containerEl: HTMLElement | undefined;
  const [elVersion, bumpEl] = createSignal(0);
  const [mod, setMod] = createSignal<
    typeof import('@brain.three.js/core') | null
  >(null);
  const [visible, setVisible] = createSignal(false);
  const [ready, setReady] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const boxRef: BrainPlotRef = (el) => {
    boxEl = el;
    bumpEl((v) => v + 1);
  };
  const containerRef: BrainPlotRef = (el) => {
    containerEl = el;
    bumpEl((v) => v + 1);
  };

  onMount(() => {
    let cancelled = false;
    import('@brain.three.js/core').then((m) => {
      if (!cancelled) setMod(() => m);
    });
    onCleanup(() => {
      cancelled = true;
    });
  });

  const kind = createMemo(() => acc(opts.kind) ?? 'cortical');
  const plotFn = createMemo<PlotFn | null>(() => {
    const m = mod();
    if (!m) return null;
    return m[PLOT_FNS[kind()]] as unknown as PlotFn;
  });

  const active = createMemo(() => acc(opts.active) ?? false);

  // IntersectionObserver lazy-mount — skipped entirely when `active`
  createEffect(() => {
    elVersion(); // re-run when refs attach
    if (active() || visible()) return;
    const el = boxEl ?? containerEl;
    if (!el) return;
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
    onCleanup(() => io.disconnect());
  });

  // options/asset overrides are plain data; serialise for stable deps
  const optionsKey = createMemo(() =>
    JSON.stringify(acc(opts.options) ?? null)
  );
  const assetsKey = createMemo(() => JSON.stringify(acc(opts.assets) ?? null));
  const prepareKey = createMemo(() => opts.prepare ?? null);

  createEffect(() => {
    const fn = plotFn();
    const container = containerEl;
    const isActive = active();
    const isVisible = visible();
    optionsKey();
    assetsKey();
    prepareKey();
    if (!container || !fn || !(isVisible || isActive)) return;

    container.innerHTML = '';
    setError(null);
    setReady(false);

    let cancelled = false;
    let handle: PlotHandle | null = null;

    const run = async () => {
      const prepare = untrack(() => opts.prepare);
      const prepared = prepare ? await prepare() : {};
      if (cancelled) return null;
      const m = untrack(mod);
      const assets = untrack(() => acc(opts.assets));
      const baseUrl = assets?.baseUrl ?? m?.defaultAssetBase();
      const mergedAssets: AssetSource = {
        ...(baseUrl ? { baseUrl } : {}),
        ...(assets?.manifest ? { manifest: assets.manifest } : {}),
      };
      const options = untrack(() => acc(opts.options)) ?? {};
      return fn(container, { ...options, ...prepared, assets: mergedAssets });
    };

    run()
      .then((h) => {
        if (cancelled || !h) {
          h?.dispose();
          return;
        }
        handle = h;
        setReady(true);
        const cb = untrack(() => opts.onHandle);
        cb?.(h);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      });

    onCleanup(() => {
      cancelled = true;
      handle?.dispose();
      const cb = untrack(() => opts.onHandle);
      cb?.(null);
    });
  });

  return { boxRef, containerRef, ready, error, visible };
}
