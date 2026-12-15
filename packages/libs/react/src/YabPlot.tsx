import type { CSSProperties, ReactNode } from 'react';
import { useYabPlot, type UseYabPlotOptions } from './use-yab-plot';

export interface YabPlotProps extends UseYabPlotOptions {
  /** extra class on the inner plot container (e.g. a fit/scale class) */
  containerClassName?: string;
  className?: string;
  style?: CSSProperties;
  /** rendered while the plot prepares/renders (replaces `ready` state) */
  fallback?: ReactNode;
  /** rendered on error — a function receives the message */
  errorFallback?: ReactNode | ((message: string) => ReactNode);
}

/**
 * Headless-ish plot host: owns the container divs and the
 * prepare/mount/dispose lifecycle via `useYabPlot`. Styling (skeleton,
 * error UI, fit/scale CSS) is left to the consumer through `fallback`,
 * `errorFallback` and `containerClassName`.
 */
export function YabPlot({
  containerClassName,
  className,
  style,
  fallback,
  errorFallback,
  active,
  ...hookOptions
}: YabPlotProps) {
  const { boxRef, containerRef, ready, error, visible } = useYabPlot({
    ...hookOptions,
    active,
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
      {/* childless of React nodes so the plot can clear it with
          innerHTML='' safely; column flex centers the fixed-width canvas */}
      <div
        ref={containerRef}
        className={containerClassName}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'safe center',
        }}
      />
      {(visible || active) && !ready && !error && fallback}
      {error &&
        (typeof errorFallback === 'function'
          ? errorFallback(error)
          : (errorFallback ?? (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 16,
                  textAlign: 'center',
                  fontSize: 14,
                }}>
                Failed to render plot: {error}
              </div>
            )))}
    </div>
  );
}
