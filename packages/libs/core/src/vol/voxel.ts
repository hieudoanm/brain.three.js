import VoxelWorkerUrl from '../worker/voxel.worker?worker&url';
import type { VoxelJob, VoxelResult } from '../worker/voxel.worker';
import { resolveWorkerUrl, type AssetSource } from '../data/manifest';
import type { VoxelShell } from './marching';
import type { NiftiSource } from './project';

export interface VoxelExtractionResult {
  vmin: number;
  vmax: number;
  threshold: number;
  posLevels: number[];
  negLevels: number[];
  shells: VoxelShell[];
}

const workers = new Map<string, Worker>();
let jobId = 0;
const pending = new Map<
  number,
  {
    resolve: (v: VoxelExtractionResult) => void;
    reject: (e: Error) => void;
  }
>();

function getWorker(source: AssetSource = {}): Worker {
  const url = resolveWorkerUrl(VoxelWorkerUrl, source);
  let w = workers.get(url);
  if (!w) {
    w = new Worker(url);
    w.onmessage = (e: MessageEvent<VoxelResult>) => {
      const msg = e.data;
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) {
        p.resolve({
          vmin: msg.vmin,
          vmax: msg.vmax,
          threshold: msg.threshold,
          posLevels: msg.posLevels,
          negLevels: msg.negLevels,
          shells: msg.shells,
        });
      } else {
        p.reject(
          new Error(`brain.three.js: voxel extraction failed: ${msg.error}`)
        );
      }
    };
    w.onerror = (e) => {
      for (const [, p] of pending) {
        p.reject(new Error(`brain.three.js: voxel worker error: ${e.message}`));
      }
      pending.clear();
    };
    workers.set(url, w);
  }
  return w;
}

async function toArrayBuffer(src: NiftiSource): Promise<ArrayBuffer> {
  if (typeof src === 'string') {
    const res = await fetch(src);
    if (!res.ok) {
      throw new Error(`brain.three.js: failed to fetch ${src} (${res.status})`);
    }
    return res.arrayBuffer();
  }
  if (src instanceof Blob) return src.arrayBuffer();
  if (src instanceof Uint8Array) {
    return src.buffer.slice(
      src.byteOffset,
      src.byteOffset + src.byteLength
    ) as ArrayBuffer;
  }
  return src;
}

/**
 * Extract nested isosurfaces from a NIfTI volume (the extraction half of
 * plotVoxelwise), in a Web Worker. Shells are world-space, sorted by
 * |level| ascending.
 */
export async function extractVoxelwise(
  nii: NiftiSource,
  opts: {
    threshold?: number | string | null;
    nLevels?: number;
    blurSigma?: number;
    smoothI?: number;
    smoothF?: number;
    vminmax?: [number | null, number | null];
  } = {},
  assets: AssetSource = {}
): Promise<VoxelExtractionResult> {
  const buf = await toArrayBuffer(nii);
  const w = getWorker(assets);
  const id = jobId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const job: VoxelJob = { id, nii: buf, ...opts };
    w.postMessage(job, [buf]);
  });
}
