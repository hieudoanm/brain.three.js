These options are shared by `plotBrain` and the framework bindings.

## Views and layout

| Option     | Type                   | Default      | Notes                                                                                                           |
| ---------- | ---------------------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `views`    | array or record        | all 8 views  | `left_lateral`, `right_lateral`, `left_medial`, `right_medial`, `superior`, `inferior`, `anterior`, `posterior` |
| `layout`   | `[rows, cols]`         | automatic    | explicit grid shape                                                                                             |
| `size`     | `{ width, height }`    | 300×250/cell | pixel size of the complete figure                                                                               |
| `zoom`     | number                 | `1.2`        | larger zooms in                                                                                                 |
| `rotation` | `{ yaw, pitch, roll }` | zero         | initial camera orbit angles in degrees                                                                          |

All views render through one WebGL context using scissor viewports. `yaw` orbits around anatomical superior, `pitch` tilts each viewport around its horizontal screen axis, and `roll` rotates the camera in its own plane. Updating rotation re-renders camera views without rebuilding geometry.

## Anatomy selection

| Option         | Type     | Default | Notes                                                                                    |
| -------------- | -------- | ------- | ---------------------------------------------------------------------------------------- |
| `systems`      | string[] | all     | include anatomical systems such as `cortical`, `subcortical`, `thalamic`, or `brainstem` |
| `structures`   | string[] | all     | explicit structure names; overrides `systems`                                            |
| `showScaffold` | bool     | `false` | render the translucent scalp visualization scaffold                                      |

## Appearance and scalar data

| Option     | Type       | Default      | Notes                                                                      |
| ---------- | ---------- | ------------ | -------------------------------------------------------------------------- |
| `style`    | string     | `'default'`  | `default`, `matte`, `sculpted`, `glossy`, `flat`, `toon`, `soft`, `sketch` |
| `cmap`     | string     | `'coolwarm'` | `coolwarm`, `viridis`, `plasma`, `greys`, `gray`                           |
| `vminmax`  | `[lo, hi]` | auto         | shared continuous colour scale bounds                                      |
| `nanColor` | color      | light gray   | color for anatomical regions without scalar data                           |
| `data`     | dict/array | categorical  | region-wise anatomical scalar values                                       |

## Assets

`assets.baseUrl` is the static directory containing `models/brain.glb`:

```ts
{
  assets: { baseUrl: '/brain-assets/' },
}
```

## Multimodal overlays

`eeg`, `meg`, `fmri`, `fnirs`, and `connectome` are optional overlay objects. Positions are always atlas-centered anatomical RAS millimetres. See [plotBrain](/docs/plots/core/brain/) for their exact shapes.
