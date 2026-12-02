import { buildAdjacency } from './adjacency';
import { smoothMasksVectorized } from './smooth';
import { subdivideLinear, evaluateSubdividedData } from './subdivide';

export interface MeshData {
  positions: Float64Array; // n*3
  faces: Uint32Array; // m*3
}

export interface PuzzlePieces {
  /** base mesh — empty for 'sharp' (Python returns empty PolyData) */
  base: MeshData | null;
  /** data pieces — single subdivided mesh for 'sharp' */
  pieces: { mesh: MeshData; data: Float64Array }[];
}

const NaN = Number.NaN;

/**
 * Port of get_puzzle_pieces: sharp region borders via smoothed per-region
 * probability fields evaluated on a 2-level subdivided mesh.
 *
 * Returns the base mesh (empty) and one data piece whose per-vertex
 * `data` array holds the argmax-class scalar value (NaN = medial wall).
 */
export function getPuzzlePieces(
  positions: Float64Array,
  faces: Uint32Array,
  rawVals: Float64Array
): PuzzlePieces {
  const nV = positions.length / 3;

  // valid_mask = ~isnan(raw) & raw != 0 ; u_vals = unique valid values
  const seen = new Set<number>();
  const uValsList: number[] = [];
  const validMask = new Uint8Array(nV);
  for (let i = 0; i < nV; i++) {
    const v = rawVals[i]!;
    if (!Number.isNaN(v) && v !== 0) {
      validMask[i] = 1;
      if (!seen.has(v)) {
        seen.add(v);
        uValsList.push(v);
      }
    }
  }
  // numpy.unique returns sorted values
  uValsList.sort((a, b) => a - b);
  const uVals = Float64Array.from(uValsList);
  const classOf = new Map<number, number>();
  uValsList.forEach((v, i) => classOf.set(v, i + 1));

  if (uVals.length === 0) {
    return {
      base: null,
      pieces: [
        {
          mesh: { positions, faces },
          data: new Float64Array(nV).fill(NaN),
        },
      ],
    };
  }

  const adj = buildAdjacency(faces, nV);
  const nK = uVals.length + 1; // +1 for the medial-wall class

  // r_masks: column 0 = invalid/medial wall, columns 1..k = one per value
  const rMasks = new Float64Array(nV * nK);
  for (let i = 0; i < nV; i++) {
    const row = i * nK;
    rMasks[row] = validMask[i] ? 0 : 1;
    if (validMask[i]) {
      rMasks[row + classOf.get(rawVals[i]!)!] = 1;
    }
  }

  const sMasks = smoothMasksVectorized(adj, rMasks, nK, 4);

  const sub = subdivideLinear(positions, faces, 2);
  const data = evaluateSubdividedData(sub, sMasks, nK, uVals);

  return {
    base: null,
    pieces: [
      {
        mesh: { positions: sub.positions, faces: sub.faces },
        data,
      },
    ],
  };
}
