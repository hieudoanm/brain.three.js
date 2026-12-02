import {
  defineComponent,
  h,
  toValue,
  type CSSProperties,
  type PropType,
  type VNodeChild,
} from 'vue';
import {
  useBrainPlot,
  type UseBrainPlotOptions,
  type BrainPlotKind,
} from './use-brain-plot';

export interface BrainPlotProps extends Omit<
  UseBrainPlotOptions,
  'prepare' | 'onHandle'
> {
  /** async data assembly — returns the full options object */
  prepare?: (() => Promise<Record<string, unknown>>) | undefined;
  /** called with the live PlotHandle once rendered, null on dispose */
  onHandle?:
    | ((handle: import('@brain.three.js/core').PlotHandle | null) => void)
    | undefined;
  /** extra class on the inner plot container (e.g. a fit/scale class) */
  containerClass?: string | undefined;
}

/** props arrive already resolved; a function prop is a getter — unwrap one
 *  level so accessors passed as props still work */
const resolve = <T>(v: T | (() => T) | undefined): T | undefined =>
  typeof v === 'function' ? (v as () => T)() : v;

/**
 * Headless-ish plot host: owns the container divs and the
 * prepare/mount/dispose lifecycle via `useBrainPlot`. Styling (skeleton,
 * error UI, fit/scale CSS) is left to the consumer through the `fallback`
 * and `error` slots plus `containerClass`.
 */
export const BrainPlot = defineComponent({
  name: 'BrainPlot',
  props: {
    kind: { type: String as PropType<BrainPlotKind>, default: undefined },
    options: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined,
    },
    prepare: {
      type: Function as PropType<() => Promise<Record<string, unknown>>>,
      default: undefined,
    },
    assets: {
      type: Object as PropType<import('@brain.three.js/core').AssetSource>,
      default: undefined,
    },
    active: {
      type: [Boolean, Function] as PropType<
        boolean | (() => boolean) | undefined
      >,
      default: undefined,
    },
    onHandle: {
      type: Function as PropType<
        (handle: import('@brain.three.js/core').PlotHandle | null) => void
      >,
      default: undefined,
    },
    containerClass: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    const { boxRef, containerRef, ready, error, visible } = useBrainPlot({
      get kind() {
        return props.kind;
      },
      get options() {
        return props.options;
      },
      get assets() {
        return props.assets;
      },
      get active() {
        const a = resolve(props.active);
        return toValue(a) ?? false;
      },
      prepare: props.prepare,
      onHandle: props.onHandle,
    });

    const activeNow = () => toValue(resolve(props.active)) ?? false;

    return () =>
      h(
        'div',
        {
          ref: boxRef,
          style: {
            width: '100%',
            height: '100%',
            position: 'relative',
          } satisfies CSSProperties,
        },
        [
          // childless of rendered nodes so the plot can clear it with
          // innerHTML='' safely; column flex centers the fixed-width canvas
          h('div', {
            ref: containerRef,
            class: props.containerClass,
            style: {
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'safe center',
            } satisfies CSSProperties,
          }),
          (visible.value || activeNow()) && !ready.value && !error.value
            ? (slots.fallback?.() ?? null)
            : null,
          error.value
            ? (slots.error?.(error.value) ??
              h(
                'div',
                {
                  style: {
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '16px',
                    textAlign: 'center',
                    fontSize: '14px',
                  } satisfies CSSProperties,
                },
                `Failed to render plot: ${error.value}`
              ))
            : null,
        ] as VNodeChild[]
      );
  },
});
