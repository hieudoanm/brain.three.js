import { parseNifti } from '../vol/nifti';
import { extractVoxelShells, type VoxelShell } from '../vol/marching';

export interface VoxelJob {
  id: number;
  /** raw .nii or .nii.gz bytes */
  nii: ArrayBuffer;
  threshold?: number | string | null;
  nLevels?: number;
  blurSigma?: number;
  smoothI?: number;
  smoothF?: number;
  vminmax?: [number | null, number | null];
}

export type VoxelResult =
  | {
      id: number;
      ok: true;
      vmin: number;
      vmax: number;
      threshold: number;
      posLevels: number[];
      negLevels: number[];
      shells: VoxelShell[];
    }
  | { id: number; ok: false; error: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<VoxelJob>) => void) | null;
  postMessage: (msg: VoxelResult, transfer?: Transferable[]) => void;
};

ctx.onmessage = async (e) => {
  const { id, nii, ...opts } = e.data;
  try {
    const vol = await parseNifti(nii);
    const shape = vol.shape;
    if (shape.length !== 3) {
      throw new Error(
        `brain.three.js: plotVoxelwise requires a 3D volume (got ${shape.length}D)`
      );
    }
    const out = extractVoxelShells(
      {
        data: vol.data,
        shape: shape as [number, number, number],
        affine: vol.affine,
      },
      {
        threshold: opts.threshold,
        nLevels: opts.nLevels,
        blurSigma: opts.blurSigma,
        smoothI: opts.smoothI,
        smoothF: opts.smoothF,
        vminmax: opts.vminmax,
      }
    );
    const transfer: Transferable[] = [];
    for (const s of out.shells) {
      transfer.push(s.positions.buffer, s.indices.buffer);
    }
    ctx.postMessage(
      {
        id,
        ok: true,
        vmin: out.vmin,
        vmax: out.vmax,
        threshold: out.threshold,
        posLevels: out.posLevels,
        negLevels: out.negLevels,
        shells: out.shells,
      },
      transfer
    );
  } catch (err) {
    ctx.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
