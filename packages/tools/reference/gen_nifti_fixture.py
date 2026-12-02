"""Generate a small synthetic NIfTI + scipy map_coordinates reference values."""
import numpy as np
import nibabel as nib
from scipy.ndimage import map_coordinates
import json, gzip, os

out = os.path.join(os.path.dirname(__file__), '../../test/fixtures')
os.makedirs(out, exist_ok=True)

rng = np.random.default_rng(0)
shape = (12, 10, 8)  # x,y,z (x fastest on disk)
vol = rng.normal(size=shape).astype(np.float32)
# non-trivial affine: rotation-ish + scaling + offset via sform
affine = np.array([
    [2.0, 0.3, -0.2, -70.0],
    [0.1, 1.9, 0.4, -50.0],
    [-0.3, 0.2, 2.1, -30.0],
    [0, 0, 0, 1.0],
])
img = nib.Nifti1Image(vol, affine)
# exercise scl_slope/inter
img.header.set_slope_inter(0.5, 1.25)
nii_path = os.path.join(out, 'synth.nii.gz')
nib.save(img, nii_path)

# reference samples: world points -> voxel coords via inv affine
img2 = nib.load(nii_path)
vol2 = img2.get_fdata()[..., 0] if img2.get_fdata().ndim > 3 else img2.get_fdata()
inv = np.linalg.inv(img2.affine)
world = np.array([
    [-70, -50, -30], [-60, -40, -20], [-71.3, -49.1, -29.7],
    [-55.5, -45.25, -25.5], [-80, -60, -40], [-70.2, -50.4, -30.9],
    [-65.0, -55.0, -35.0], [-72.9, -48.8, -31.2],
], dtype=np.float64)
vox = (inv @ np.hstack([world, np.ones((len(world), 1))]).T)[:3].T
lin = map_coordinates(vol2, vox.T, order=1, mode='nearest')
near = map_coordinates(vol2, vox.T, order=0, mode='nearest')
json.dump({
    'world': world.tolist(),
    'linear': lin.tolist(),
    'nearest': near.tolist(),
    'vox': vox.T.tolist(),
    'shape': list(shape),
}, open(os.path.join(out, 'nifti_sample.json'), 'w'))
print('wrote', nii_path)
