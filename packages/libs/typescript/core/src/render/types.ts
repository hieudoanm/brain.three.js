/** Shared types for plots and renderers. */

export type ViewName =
  | 'left_lateral'
  | 'right_lateral'
  | 'left_medial'
  | 'right_medial'
  | 'superior'
  | 'inferior'
  | 'anterior'
  | 'posterior';

export interface ViewConfig {
  pos: [number, number, number];
  up: [number, number, number];
  /** which hemisphere(s) this view shows: 'L', 'R' or 'both' */
  side: 'L' | 'R' | 'both';
}

/** Camera orbit angles in degrees. Yaw is around anatomical superior (z);
 * pitch is around each view's horizontal screen axis; roll is around the
 * view direction. */
export interface ViewRotation {
  yaw?: number;
  pitch?: number;
  roll?: number;
}

export type ViewsOption =
  ViewName[] | Record<string, ViewConfig> | null | undefined;

export interface Size {
  width: number;
  height: number;
}

export interface PlotHandle {
  /** The container element the plot renders into. */
  readonly element: HTMLElement;
  /** Re-render with new options (merged over the originals). */
  update(options: Record<string, unknown>): Promise<PlotHandle> | PlotHandle;
  /** Set absolute camera orbit angles in degrees without rebuilding geometry. */
  setRotation?(rotation: ViewRotation): Required<ViewRotation>;
  /** Add camera orbit angle deltas in degrees without rebuilding geometry. */
  rotate?(delta: ViewRotation): Required<ViewRotation>;
  /** Render the current scene (plus colorbar) to a PNG data URL. */
  toPNG(): Promise<string>;
  /** Release GPU resources and remove the canvas. */
  dispose(): void;
}

export type StyleName =
  | 'default'
  | 'matte'
  | 'sculpted'
  | 'glossy'
  | 'flat'
  | 'toon'
  | 'soft'
  | 'sketch';
