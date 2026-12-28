These options are shared by `plotCortical` and the framework bindings.

## Views and layout

| Option   | Type                | Default      | Notes                                                                                                           |
| -------- | ------------------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `views`  | array or record     | all 8 views  | `left_lateral`, `right_lateral`, `left_medial`, `right_medial`, `superior`, `inferior`, `anterior`, `posterior` |
| `layout` | `[rows, cols]`      | automatic    | explicit grid shape                                                                                             |
| `size`   | `{ width, height }` | 300×250/cell | pixel size of the complete figure                                                                               |
| `zoom`   | number              | `1.2`        | larger zooms in                                                                                                 |

All views render through one WebGL context using scissor viewports.

## Appearance

| Option     | Type        | Default         | Notes                                                                      |
| ---------- | ----------- | --------------- | -------------------------------------------------------------------------- |
| `style`    | string      | `'default'`     | `default`, `matte`, `sculpted`, `glossy`, `flat`, `toon`, `soft`, `sketch` |
| `cmap`     | string      | `'coolwarm'`    | `coolwarm`, `viridis`, `plasma`, `greys`, `gray`                           |
| `vminmax`  | `[lo, hi]`  | auto            | continuous colour scale bounds                                             |
| `nanColor` | color       | white           | color for missing/unmapped region values                                   |
| `outline`  | bool / dict | style-dependent | silhouette shell; dict keys `color`, `line_width`, `lighting`              |

## Assets

`assets.baseUrl` is the static directory containing `models/brainthree20.glb`:

```ts
{
  assets: {
    baseUrl: '/brain-assets/';
  }
}
```

Use it for CDN hosting, a custom asset directory, or deployments under a `basePath`.

## PlotHandle

Every successful render returns:

```ts
interface PlotHandle {
  element: HTMLElement;
  update(options): Promise<PlotHandle>;
  toPNG(): Promise<string>;
  dispose(): void;
}
```

`update()` re-renders with merged options, `toPNG()` returns a data URL including the colorbar when present, and `dispose()` releases the WebGL context.
