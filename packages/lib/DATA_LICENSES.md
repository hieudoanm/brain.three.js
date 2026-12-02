# Data & asset licenses

`brain.three.js` ships pre-converted binary assets under `assets/` produced by
`tools/convert/convert.py` from the resources listed in the upstream
`yabplot/data/registry.txt` (source commit pinned in `assets/manifest.json`).
All registry files are distributed by the yabplot authors via OSF; each row
below links the exact registry download.

**License status:** the upstream registry does not state per-atlas licenses.
Citations are given for every atlas; where a license could not be confirmed from
the source distribution it is marked **unconfirmed** — treat these as "freely
distributed for research use" and verify before redistribution.

## Cortical parcellations (vertex → region label maps)

| Key            | Regions | Source                        | Reference                                                               | License     |
| -------------- | ------- | ----------------------------- | ----------------------------------------------------------------------- | ----------- |
| `aparc`        | 70      | https://osf.io/q5a2v/download | Desikan et al., 2006, NeuroImage — doi:10.1016/j.neuroimage.2006.01.021 | unconfirmed |
| `aal3`         | —       | https://osf.io/rcjqk/download | Rolls et al., 2020, NeuroImage — doi:10.1016/j.neuroimage.2019.116189   | unconfirmed |
| `brainnetome`  | —       | https://osf.io/5nr4x/download | Fan et al., 2016, Cerebral Cortex — doi:10.1093/cercor/bhw157           | unconfirmed |
| `schaefer100`  | 100     | https://osf.io/782gu/download | Schaefer et al., 2018, Cerebral Cortex — doi:10.1093/cercor/bhx179      | unconfirmed |
| `schaefer200`  | 200     | https://osf.io/9uzc8/download | Schaefer et al., 2018                                                   | unconfirmed |
| `schaefer300`  | 300     | https://osf.io/jcu8a/download | Schaefer et al., 2018                                                   | unconfirmed |
| `schaefer400`  | 400     | https://osf.io/k8dvw/download | Schaefer et al., 2018                                                   | unconfirmed |
| `schaefer1000` | 1000    | https://osf.io/m3ze7/download | Schaefer et al., 2018                                                   | unconfirmed |

## Cortical surface meshes (context bmesh)

Group-average HCP fs_LR 32k surfaces in `MNI152NLin6Asym` space (Human
Connectome Project data — HCP data use terms apply upstream).

| Key             | Surface                        | Source                        | License                   |
| --------------- | ------------------------------ | ----------------------------- | ------------------------- |
| `midthickness`  | mid- cortical ribbon (default) | https://osf.io/xaktf/download | unconfirmed (HCP-derived) |
| `pial`          | outer grey matter              | https://osf.io/knpg8/download | unconfirmed (HCP-derived) |
| `white`         | inner white matter             | https://osf.io/wfc5t/download | unconfirmed (HCP-derived) |
| `swm`           | smoothed white matter          | https://osf.io/hpbc9/download | unconfirmed (HCP-derived) |
| `inflated`      | smoothed, sulci exposed        | https://osf.io/kfzjg/download | unconfirmed (HCP-derived) |
| `very_inflated` | near-spherical                 | https://osf.io/xp9jr/download | unconfirmed (HCP-derived) |

## Medial wall label

| Key            | Description                                      | Source                        | License                   |
| -------------- | ------------------------------------------------ | ----------------------------- | ------------------------- |
| `nomedialwall` | per-vertex medial-wall mask for midthickness L/R | https://osf.io/2rgmc/download | unconfirmed (HCP-derived) |

## Subcortical atlases (per-region surface meshes)

| Key              | Regions              | Source                        | Reference                                                                | License     |
| ---------------- | -------------------- | ----------------------------- | ------------------------------------------------------------------------ | ----------- |
| `aseg`           | 14                   | https://osf.io/8akre/download | Fischl et al., 2002, Neuron — doi:10.1016/S0896-6273(02)00569-X          | unconfirmed |
| `aal3`           | 52 + 26 cerebellar   | https://osf.io/yvheg/download | Rolls et al., 2020                                                       | unconfirmed |
| `aal3_nocer`     | 52 (no cerebellum)   | https://osf.io/a59sj/download | Rolls et al., 2020                                                       | unconfirmed |
| `brainnetome_sc` | —                    | https://osf.io/f9u3m/download | Fan et al., 2016                                                         | unconfirmed |
| `musus100`       | 100                  | https://osf.io/ak3hb/download | He, C. et al., 2023, Brain Struct Funct — doi:10.1007/s00429-022-02547-1 | unconfirmed |
| `musus100_dbn`   | 20 deep brain nuclei | https://osf.io/9g5z7/download | He, C. et al., 2023                                                      | unconfirmed |
| `musus100_tha`   | thalamic subregions  | https://osf.io/xrd9j/download | He, C. et al., 2023                                                      | unconfirmed |
| `tian2020_s1`    | 16                   | https://osf.io/9z7wm/download | Tian et al., 2020, Nature Neuroscience — doi:10.1038/s41593-020-00711-6  | unconfirmed |

## Tract atlases (streamline bundles)

| Key              | Bundles | Source                        | Reference                                                              | License     |
| ---------------- | ------- | ----------------------------- | ---------------------------------------------------------------------- | ----------- |
| `xtract_tiny`    | 42      | https://osf.io/a73x2/download | Warrington et al., 2020, Science Advances — doi:10.1126/sciadv.aba8245 | unconfirmed |
| `xtract_small`   | 42      | https://osf.io/bmn3a/download | Warrington et al., 2020                                                | unconfirmed |
| `xtract_medium`  | 42      | https://osf.io/7tbjg/download | Warrington et al., 2020                                                | unconfirmed |
| `xtract_large`   | 42      | https://osf.io/pktq6/download | Warrington et al., 2020                                                | unconfirmed |
| `hcp1065_tiny`   | —       | https://osf.io/jzk7p/download | HCP-derived tractography atlas                                         | unconfirmed |
| `hcp1065_small`  | —       | https://osf.io/ynpa5/download | HCP-derived tractography atlas                                         | unconfirmed |
| `hcp1065_medium` | —       | https://osf.io/kjf8e/download | HCP-derived tractography atlas                                         | unconfirmed |

## Colormaps

The 256-entry RGBA tables under `assets/bin/colormaps/` are generated from
**matplotlib** (PSF, BSD-style license) and **cmocean** (Thyng et al., 2016, MIT
license) colormap definitions.

## Code

`brain.three.js` itself is MIT-licensed (see `LICENSE`). The upstream Python
reference, `teanijarv/yabplot`, is also MIT-licensed.
