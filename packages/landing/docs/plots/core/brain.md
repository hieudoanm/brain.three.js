`plotBrain` renders the consolidated whole-brain GLB. It can show categorical anatomy, paint region-wise scalar data, and overlay EEG/MEG/fMRI/fNIRS visualization data in the same anatomical coordinate frame.

```ts
import { plotBrain } from '@brain.three.js/core';

const handle = await plotBrain(container, {
  atlas: 'brain',
  systems: ['cortical'],
  data: {
    L_precentral_gyrus: 1.8,
    R_precentral_gyrus: 1.2,
  },
  views: ['left_lateral', 'right_lateral'],
  style: 'sculpted',
  cmap: 'coolwarm',
  vminmax: [-2, 2],
  zoom: 0.9,
  assets,
});
```

## Anatomy data forms

| Form                     | Behaviour                                                       |
| ------------------------ | --------------------------------------------------------------- |
| `undefined` / `null`     | Categorical view — embedded per-structure colors                |
| `Record<string, number>` | Dict keyed by structure name; missing structures use `nanColor` |
| `ArrayLike<number>`      | Values in atlas region order (`getAtlasRegions`)                |

Structure names must match metadata exactly, for example `L_precentral_gyrus`, `R_precentral_gyrus`, `L_thalamus`, or `M_optic_chiasm`.

## Coordinate frame

Every overlay position uses anatomical RAS millimetres. The origin is the atlas anatomical bounding-box midpoint (not MNI/scanner/AC-PC):

- `x`: left-negative / right-positive
- `y`: posterior-negative / anterior-positive
- `z`: inferior-negative / superior-positive

This is the frame returned by both the TypeScript and Python loaders. It is your responsibility to coregister acquisition coordinates into this frame.

## EEG

```ts
await plotBrain(container, {
  systems: ['cortical'],
  showScaffold: true,
  eeg: {
    electrodes: [
      { name: 'Cz', position: [0, -10, 105], value: 1.2 },
      { name: 'C3', position: [-52, -10, 86], value: -0.7 },
    ],
    radius: 2.5,
  },
});
```

`electrode.value` or an ordered `values` array controls color. Missing values use the default electrode color.

## MEG

```ts
await plotBrain(container, {
  systems: ['cortical'],
  meg: {
    sensors: [
      {
        name: 'M1',
        position: [-55, 0, 85],
        orientation: [-0.5, 0, 0.85],
        value: 0.8,
      },
    ],
    showOrientations: true,
    orientationLength: 12,
  },
});
```

Orientations are optional vectors in the same RAS coordinate axes; they are normalized for display.

## fMRI

```ts
await plotBrain(container, {
  systems: ['cortical'],
  fmri: {
    points: [
      [-36, -3, 43],
      [-38, -5, 45],
    ],
    values: [4.2, 3.6],
    pointSize: 5,
  },
});
```

`points` are statistical or activation samples. This is a visualization API, not a volume projection or interpolation engine.

## fNIRS

```ts
await plotBrain(container, {
  systems: ['cortical'],
  showScaffold: true,
  fnirs: {
    sources: [{ name: 'S1', position: [-35, 55, 75] }],
    detectors: [{ name: 'D1', position: [-55, 45, 70] }],
    channels: [{ source: 'S1', detector: 'D1', value: 1.8 }],
  },
});
```

Sources and detectors can be referenced by index or name. Channels render as tubes; optodes render as red/blue spheres.

## Camera rotation

Pass an initial orbit or adjust the live handle without rebuilding anatomy:

```ts
const handle = await plotBrain(container, {
  systems: ['cortical'],
  rotation: { yaw: 20, pitch: 8 },
});

handle.rotate({ yaw: 15 });
handle.setRotation({ yaw: 0, pitch: 0, roll: 0 });
```

Angles are degrees. `yaw` orbits around anatomical superior, `pitch` tilts around each viewport's horizontal screen axis, and `roll` rotates the view in plane.

## Selection and rendering

Use `systems` to focus on anatomical systems (`cortical`, `subcortical`, `thalamic`, `cerebellar`, `brainstem`, `white_matter_tract`, `ventricular`) or `structures` for exact names. `showScaffold` adds the transparent scalp envelope. All [shared options](/docs/reference/options/) apply.
