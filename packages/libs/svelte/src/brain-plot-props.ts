import { get } from 'svelte/store';
import type { Snippet } from 'svelte';
import type { AssetSource, PlotHandle } from '@brain.three.js/core';
import type {
  CreateBrainPlotOptions,
  MaybeStore,
  BrainPlotKind,
} from './create-brain-plot';

export interface BrainPlotProps extends Omit<
  CreateBrainPlotOptions,
  'prepare' | 'onHandle'
> {
  /** async data assembly — returns the full options object */
  prepare?: (() => Promise<Record<string, unknown>>) | undefined;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?: ((handle: PlotHandle | null) => void) | undefined;
  /** extra class on the inner plot container (e.g. a fit/scale class) */
  containerClass?: string | undefined;
  /** rendered while the plot prepares/renders */
  fallback?: Snippet | undefined;
  /** rendered on error — receives the message */
  errorFallback?: Snippet<[string]> | undefined;
  class?: string | undefined;
  style?: string | Record<string, string | number | undefined> | undefined;
}

/** props may be stores, getters or plain values — resolve one level */
export const resolveProp = <T>(
  v: MaybeStore<T> | (() => T) | undefined
): T | undefined => {
  if (v && typeof (v as { subscribe?: unknown }).subscribe === 'function')
    return get(v as never);
  if (typeof v === 'function') return (v as () => T)();
  return v as T | undefined;
};
