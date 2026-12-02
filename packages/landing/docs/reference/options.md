All six plot functions accept the same core options object — only `data`/`nii`
and a few extras differ. This page documents the shared surface.

## Container & size

```ts
const handle = await plotCortical(document.getElementById('brain')!, {
  size: { width: 800, height: 600 }, // pixel size of the plot area
});
```

- `size` sets the render resolution; the canvas fills whatever CSS box you give
  the container.
- For multi-view layouts, `size` is the **total** canvas size, split across
  views.

## Views

```ts
views: ['left_lateral', 'right_lateral']          // preset names
views: {                                          // or custom cameras
  custom: { pos: [1, 0, 0], up: [0, 0, 1], side: 'both' },
}
views: null                                       // default 2-view lateral pair
```

Presets: `left_lateral`, `right_lateral`, `left_medial`, `right_medial`,
`superior`, `inferior`, `anterior`, `posterior`. Custom `ViewConfig` entries are
named keys; `side` controls hemisphere clipping (`'L'`, `'R'`, `'both'`).

## Layout

`layout: [rows, cols]` — grid arrangement for multiple views. Default auto-packs
(e.g. 4 views → 2×2). Single view ignores it.

## Styles

| `style`    | Look                                  |
| ---------- | ------------------------------------- |
| `default`  | standard lit material                 |
| `matte`    | diffuse, soft                         |
| `sculpted` | wrapped diffuse + stronger silhouette |
| `glossy`   | specular highlights                   |
| `flat`     | unlit; auto-enables outline           |
| `toon`     | cel-shaded; auto-enables outline      |
| `soft`     | very soft shading                     |
| `sketch`   | stipple dots, view-dependent          |

## Colormaps & scales

- `cmap` — any matplotlib colormap name (`'coolwarm'`, `'viridis'`, `'RdBu_r'`,
  …) — tables are bundled.
- `vminmax: [lo, hi]` — color scale bounds; `null` entries auto-range. For
  diverging data prefer symmetric bounds.
- `nanColor` — colour for unmapped/NaN data (default white-ish).
- `nanAlpha` — opacity for unmapped regions
  (subcortical/tracts/voxelwise-adjacent paths).

## Zoom

`zoom` — orthographic camera zoom, `>1` in, `<1` out. Default `1.2` (Python
parity). The gallery uses `0.9` for breathing room.

## Outlines & contours

- `outline` — silhouette shell around closed meshes: `true`, `false`, or a style
  dict `{ color, line_width, lighting }`. Default: on for
  `flat`/`toon`/`sketch`, off otherwise.
- `contours` (cortical only) — region-boundary tubes: `true`, a style dict, a
  name list/bool mask, or `{region: kwargs}`.

## procVertices

`'sharp' | 'blur' | null` — smooth per-vertex scalar values before colouring
(`'blur'` = gaussian over the mesh). Cortical + vertexwise.

## RegionData

```ts
type RegionData = Record<string, number> | ArrayLike<number>;
```

Dict keys are exact atlas region names (`getAtlasRegions` lists them); arrays
are in atlas order. Unknown dict keys warn; absent regions →
`nanColor`/`nanAlpha`.

## assets

```ts
interface AssetSource {
  baseUrl?: string; // dir containing manifest.json
  manifest?: Manifest; // pre-loaded manifest (custom atlases)
}
```

See [Assets & atlases](/docs/guides/assets/).

## PlotHandle

Every plot resolves to:

```ts
interface PlotHandle {
  readonly element: HTMLElement;
  update(options): Promise<PlotHandle> | PlotHandle; // re-render, merged options
  toPNG(): Promise<string>; // PNG data URL incl. colorbar
  dispose(): void; // free GPU resources
}
```

`update()` reuses the WebGL context — prefer it over calling the plot function
again (each call creates a new context; browsers cap ~16 live ones).
