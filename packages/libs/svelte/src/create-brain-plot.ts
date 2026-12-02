import { writable, type Readable, type Unsubscriber } from 'svelte/store';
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

/** plain value or Svelte store — pass a store for reactive updates */
export type MaybeStore<T> = T | Readable<T>;

const isStore = <T>(v: unknown): v is Readable<T> =>
  !!v && typeof (v as Readable<T>).subscribe === 'function';

export interface CreateBrainPlotOptions {
  kind?: MaybeStore<BrainPlotKind | undefined>;
  /** static options merged under the prepared ones */
  options?: MaybeStore<Record<string, unknown> | undefined>;
  /** async data assembly — returns the full options object (plain value;
   *  function-typed so it can't double as a store) */
  prepare?: (() => Promise<Record<string, unknown>>) | undefined;
  /** override the asset base (defaults to the module's own resolution) */
  assets?: MaybeStore<AssetSource | undefined>;
  /** when true, mount immediately — skips the IntersectionObserver wait but
   *  still lazy-loads the module */
  active?: MaybeStore<boolean | undefined>;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?: ((handle: PlotHandle | null) => void) | undefined;
}

export interface CreateBrainPlotResult {
  /** Svelte action — `use:boxRef` on the lazy-mount target */
  boxRef: (el: Element) => void;
  /** Svelte action — `use:containerRef` on the element owning the canvas */
  containerRef: (el: Element) => void;
  /** true once the first frame has rendered — `$ready` in components */
  ready: Readable<boolean>;
  /** set when prepare/render rejected — `$error` */
  error: Readable<string | null>;
  /** true when the container has scrolled near the viewport — `$visible` */
  visible: Readable<boolean>;
  /** resolved `active` flag — `$active` */
  active: Readable<boolean>;
  /** cancel pending work, dispose the plot and unsubscribe — call from
   *  `onDestroy` when using the hook outside `<BrainPlot>` */
  destroy: () => void;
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
  let mod: typeof import('@brain.three.js/core') | null = null;
  let handle: PlotHandle | null = null;
  let cleanup: (() => void) | undefined;
  let io: IntersectionObserver | undefined;
  let destroyed = false;
  let lastKey: string | null = null;

  let kindVal: BrainPlotKind = 'cortical';
  let optionsVal: Record<string, unknown> = {};
  let assetsVal: AssetSource | undefined;
  let activeVal = false;
  let visibleVal = false;

  const ready = writable(false);
  const error = writable<string | null>(null);
  const visible = writable(false);
  const activeNow = writable(false);

  const unsubs: Unsubscriber[] = [];

  const schedule = () => {
    if (destroyed) return;
    const container = containerEl;
    const fn = mod ? (mod[PLOT_FNS[kindVal]] as unknown as PlotFn) : null;
    if (!container || !fn || !(visibleVal || activeVal)) return;

    // options are plain data — serialise to skip no-op re-renders
    const key = JSON.stringify({
      k: kindVal,
      o: optionsVal,
      a: assetsVal ?? null,
    });
    if (key === lastKey && handle) return;
    lastKey = key;

    cleanup?.();
    container.innerHTML = '';
    error.set(null);
    ready.set(false);

    let runCancelled = false;
    const run = async () => {
      const prepared = opts.prepare ? await opts.prepare() : {};
      if (runCancelled) return null;
      const baseUrl = assetsVal?.baseUrl ?? mod?.defaultAssetBase();
      const mergedAssets: AssetSource = {
        ...(baseUrl ? { baseUrl } : {}),
        ...(assetsVal?.manifest ? { manifest: assetsVal.manifest } : {}),
      };
      return fn(container, {
        ...optionsVal,
        ...prepared,
        assets: mergedAssets,
      });
    };

    run()
      .then((h) => {
        if (runCancelled || !h) {
          h?.dispose();
          return;
        }
        handle = h;
        ready.set(true);
        opts.onHandle?.(h);
      })
      .catch((e: unknown) => {
        if (!runCancelled) {
          error.set(e instanceof Error ? e.message : String(e));
        }
      });

    cleanup = () => {
      runCancelled = true;
      handle?.dispose();
      handle = null;
      opts.onHandle?.(null);
    };
  };

  const ensureIO = () => {
    if (destroyed || activeVal || visibleVal || io) return;
    const el = boxEl ?? containerEl;
    if (!el) return;
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          visibleVal = true;
          visible.set(true);
          io?.disconnect();
          io = undefined;
          schedule();
        }
      },
      { rootMargin: '400px' }
    );
    io.observe(el);
  };

  const attach = (el: Element, isBox: boolean) => {
    if (!(el instanceof HTMLElement)) return;
    if (isBox) boxEl = el;
    else containerEl = el;
    ensureIO();
    schedule();
  };

  const boxRef = (el: Element) => attach(el, true);
  const containerRef = (el: Element) => attach(el, false);

  // lazy-load the module once — stays out of the initial bundle
  void import('@brain.three.js/core').then((m) => {
    mod = m;
    schedule();
  });

  // store-or-value options; stores re-trigger schedule on emission
  const watch = <T>(
    v: MaybeStore<T> | undefined,
    apply: (val: T | undefined) => void
  ) => {
    if (isStore<T>(v)) {
      unsubs.push(
        v.subscribe((val) => {
          apply(val);
          schedule();
        })
      );
    } else {
      apply(v);
    }
  };

  watch(opts.kind, (v) => {
    kindVal = v ?? 'cortical';
  });
  watch(opts.options, (v) => {
    optionsVal = v ?? {};
  });
  watch(opts.assets, (v) => {
    assetsVal = v;
  });
  watch(opts.active, (v) => {
    activeVal = v ?? false;
    activeNow.set(activeVal);
    ensureIO();
  });

  const destroy = () => {
    destroyed = true;
    cleanup?.();
    io?.disconnect();
    for (const unsub of unsubs) unsub();
  };

  return {
    boxRef,
    containerRef,
    ready,
    error,
    visible,
    active: activeNow,
    destroy,
  };
}
