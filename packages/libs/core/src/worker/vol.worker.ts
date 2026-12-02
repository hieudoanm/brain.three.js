import { parseNifti, invertAffine, worldToVoxel } from '../vol/nifti';
import { sampleVolume, type Interpolation } from '../vol/sample';

export interface VolSampleJob {
  id: number;
  /** raw .nii or .nii.gz bytes */
  nii: ArrayBuffer;
  /** flat xyz world coordinates to sample at */
  points: Float32Array;
  interpolation: Interpolation;
}

export type VolSampleResult =
  | { id: number; ok: true; data: Float32Array; affine: Float64Array }
  | { id: number; ok: false; error: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<VolSampleJob>) => void) | null;
  postMessage: (msg: VolSampleResult, transfer?: Transferable[]) => void;
};

ctx.onmessage = async (e) => {
  const { id, nii, points, interpolation } = e.data;
  try {
    const vol = await parseNifti(nii);
    const inv = invertAffine(vol.affine);
    const vox = worldToVoxel(points, inv);
    const out = sampleVolume(vol, vox, interpolation);
    ctx.postMessage({ id, ok: true, data: out, affine: vol.affine }, [
      out.buffer,
      vol.affine.buffer,
    ]);
  } catch (err) {
    ctx.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
