import { Show, type Accessor, type JSX, type JSXElement } from 'solid-js';
import type { PlotHandle } from '@brain.three.js/core';
import {
  createBrainPlot,
  type CreateBrainPlotOptions,
  type MaybeAccessor,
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
  containerClass?: string;
  class?: string;
  style?: JSX.CSSProperties;
  /** rendered while the plot prepares/renders (replaces `ready` state) */
  fallback?: JSXElement;
  /** rendered on error — a function receives the message */
  errorFallback?: JSXElement | ((message: string) => JSXElement);
}

const unwrap = <T,>(v: MaybeAccessor<T> | undefined): T | undefined =>
  typeof v === 'function' ? (v as Accessor<T>)() : v;

/**
 * Headless-ish plot host: owns the container divs and the
 * prepare/mount/dispose lifecycle via `createBrainPlot`. Styling (skeleton,
 * error UI, fit/scale CSS) is left to the consumer through `fallback`,
 * `errorFallback` and `containerClass`.
 */
export function BrainPlot(props: BrainPlotProps) {
  const { boxRef, containerRef, ready, error, visible } = createBrainPlot({
    get kind() {
      return unwrap(props.kind);
    },
    get options() {
      return unwrap(props.options);
    },
    get assets() {
      return unwrap(props.assets);
    },
    get active() {
      return unwrap(props.active) ?? false;
    },
    prepare: props.prepare,
    onHandle: props.onHandle,
  });

  const isActive = () => unwrap(props.active) ?? false;

  return (
    <div
      ref={boxRef}
      class={props.class}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        ...props.style,
      }}>
      {/* childless of JSX nodes so the plot can clear it with
          innerHTML='' safely; column flex centers the fixed-width canvas */}
      <div
        ref={containerRef}
        class={props.containerClass}
        style={{
          width: '100%',
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'safe center',
        }}
      />
      <Show when={(visible() || isActive()) && !ready() && !error()}>
        {props.fallback}
      </Show>
      <Show when={error()}>
        {(msg) =>
          typeof props.errorFallback === 'function'
            ? props.errorFallback(msg())
            : (props.errorFallback ?? (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '16px',
                    'text-align': 'center',
                    'font-size': '14px',
                  }}>
                  Failed to render plot: {msg()}
                </div>
              ))
        }
      </Show>
    </div>
  );
}
