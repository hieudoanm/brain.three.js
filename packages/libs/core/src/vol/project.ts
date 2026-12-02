import VolWorkerUrl from '../worker/vol.worker?worker&url';
import {
  assetBase,
  fetchAsset,
  fetchManifest,
  f32View,
  i32View,
  resolveWorkerUrl,
  u32View,
  type AssetSource,
} from '../data/manifest';
import type { Interpolation } from './sample';
import type { VolSampleJob, VolSampleResult } from '../worker/vol.worker';

export type NiftiSource = ArrayBuffer | Uint8Array | Blob | string;

const workers = new Map<string, Worker>();
let jobId = 0;
const pending = new Map<
  number,
  {
    resolve: (v: { data: Float32Array; affine: Float64Array }) => void;
    reject: (e: Error) => void;
  }
>();

function getWorker(source: AssetSource = {}): Worker {
  const url = resolveWorkerUrl(VolWorkerUrl, source);
  let w = workers.get(url);
  if (!w) {
    w = new Worker(url);
    w.onmessage = (e: MessageEvent<VolSampleResult>) => {
      const msg = e.data;
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) {
        p.resolve({ data: msg.data, affine: msg.affine });
      } else {
        p.reject(
          new Error(`brain.three.js: volume sampling failed: ${msg.error}`)
        );
      }
    };
    w.onerror = (e) => {
      // fail all pending — worker errors are not attributable to one job
      for (const [, p] of pending)
        p.reject(new Error(`brain.three.js: worker error: ${e.message}`));
      pending.clear();
    };
    workers.set(url, w);
  }
  return w;
}

async function toArrayBuffer(src: NiftiSource): Promise<ArrayBuffer> {
  if (typeof src === 'string') {
    const res = await fetch(src);
    if (!res.ok)
      throw new Error(`brain.three.js: failed to fetch ${src} (${res.status})`);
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
 * Sample a NIfTI volume at arbitrary world-space xyz points, in a Web
 * Worker. Returns one Float32Array aligned with `points`.
 */
export async function sampleVolumeAtPoints(
  nii: NiftiSource,
  points: Float32Array,
  interpolation: Interpolation = 'linear',
  assets: AssetSource = {}
): Promise<{ data: Float32Array; affine: Float64Array }> {
  const buf = await toArrayBuffer(nii);
  const w = getWorker(assets);
  const id = jobId++;
  const ptsCopy = points.slice(); // worker takes ownership via transfer
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const job: VolSampleJob = {
      id,
      nii: buf,
      points: ptsCopy,
      interpolation,
    };
    w.postMessage(job, [buf, ptsCopy.buffer]);
  });
}

export interface BmeshSurfaces {
  L: { positions: Float32Array; faces: Uint32Array; nVertices: number };
  R: { positions: Float32Array; faces: Uint32Array; nVertices: number };
}

/** Load a standard cortical bmesh ('midthickness' etc.) as typed arrays. */
export async function loadBmeshSurfaces(
  name = 'midthickness',
  assets: AssetSource = {}
): Promise<BmeshSurfaces> {
  const manifest = await fetchManifest(assets);
  const base = assetBase(assets);
  const entry = manifest.bmeshes[name];
  if (!entry) {
    throw new Error(
      `brain.three.js: unknown bmesh "${name}". Available: ${Object.keys(manifest.bmeshes).join(', ')}`
    );
  }
  const [pl, fl, pr, fr] = await Promise.all([
    fetchAsset(base, entry.L.positions),
    fetchAsset(base, entry.L.faces),
    fetchAsset(base, entry.R.positions),
    fetchAsset(base, entry.R.faces),
  ]);
  return {
    L: {
      positions: f32View(pl),
      faces: u32View(fl),
      nVertices: entry.L.nVertices,
    },
    R: {
      positions: f32View(pr),
      faces: u32View(fr),
      nVertices: entry.R.nVertices,
    },
  };
}

export interface ProjectVol2SurfOptions {
  /** standard bmesh name (default 'midthickness'); custom meshes unsupported here — pass data to plotVertexwise directly */
  bmesh?: string;
  maskMedialWall?: boolean;
  interpolation?: Interpolation;
  assets?: AssetSource;
}

export interface ProjectedSurface {
  lh: Float32Array;
  rh: Float32Array;
  /** voxel->world affine of the source volume */
  affine: Float64Array | null;
}

/**
 * Port of project_vol2surf: sample a NIfTI volume at the vertices of the
 * standard bmesh (default midthickness), optionally masking the medial
 * wall to NaN. Returns per-vertex arrays for plotVertexwise.
 */
export async function projectVol2Surf(
  nii: NiftiSource,
  options: ProjectVol2SurfOptions = {}
): Promise<ProjectedSurface> {
  const interpolation = options.interpolation ?? 'linear';
  if (interpolation !== 'linear' && interpolation !== 'nearest') {
    throw new Error(
      "brain.three.js: interpolation must be 'linear' or 'nearest'"
    );
  }
  const bmeshName = options.bmesh ?? 'midthickness';
  const maskWall = options.maskMedialWall ?? true;

  const surfaces = await loadBmeshSurfaces(bmeshName, options.assets ?? {});
  const nL = surfaces.L.nVertices;
  const nR = surfaces.R.nVertices;

  // medial wall masks (nomedialwall label == 0 -> NaN), standard meshes only
  let maskL: Uint8Array | null = null;
  let maskR: Uint8Array | null = null;
  if (maskWall) {
    const manifest = await fetchManifest(options.assets ?? {});
    const base = assetBase(options.assets ?? {});
    const lab = manifest.labels['nomedialwall'];
    if (lab) {
      const [bl, br] = await Promise.all([
        fetchAsset(base, lab.L.data),
        fetchAsset(base, lab.R.data),
      ]);
      const l = i32View(bl);
      const r = i32View(br);
      maskL = new Uint8Array(nL);
      maskR = new Uint8Array(nR);
      for (let i = 0; i < nL; i++) maskL[i] = l[i] === 0 ? 1 : 0;
      for (let i = 0; i < nR; i++) maskR[i] = r[i] === 0 ? 1 : 0;
    } else {
      console.warn(
        'brain.three.js: medial wall masking is only supported for standard meshes; skipping.'
      );
    }
  }

  const pts = new Float32Array((nL + nR) * 3);
  pts.set(surfaces.L.positions.subarray(0, nL * 3), 0);
  pts.set(surfaces.R.positions.subarray(0, nR * 3), nL * 3);

  const { data: sampled, affine } = await sampleVolumeAtPoints(
    nii,
    pts,
    interpolation,
    options.assets ?? {}
  );
  const lh = sampled.slice(0, nL);
  const rh = sampled.slice(nL);
  if (maskL) for (let i = 0; i < nL; i++) if (maskL[i]) lh[i] = NaN;
  if (maskR) for (let i = 0; i < nR; i++) if (maskR[i]) rh[i] = NaN;

  return { lh, rh, affine };
}
