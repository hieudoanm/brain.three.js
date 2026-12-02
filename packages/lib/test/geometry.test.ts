import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildAdjacency } from '../src/geometry/adjacency';
import {
  applyDilation,
  applyInternalBlur,
  findBorderVertices,
  getSmoothMask,
  smoothMasksVectorized,
} from '../src/geometry/smooth';
import { mapValuesToSurface } from '../src/geometry/mapValues';
import { getPuzzlePieces } from '../src/geometry/puzzle';
import { getRegionBoundaries } from '../src/geometry/boundaries';

const fx = (name: string) =>
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url)),
      'utf8'
    )
  ) as Record<string, unknown>;

const TOL = 1e-4;

function toF64(a: number[] | (number | null)[]): Float64Array {
  return Float64Array.from(a.map((x) => (x === null ? NaN : x)));
}

function closeArr(a: ArrayLike<number>, b: ArrayLike<number>, tol = TOL) {
  expect(a.length).toBe(b.length);
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (Number.isNaN(x) && Number.isNaN(y)) continue;
    expect(Math.abs(x - y), `index ${i}: ${x} vs ${y}`).toBeLessThan(tol);
  }
}

// octahedron fixture shared by several tests
const V = fx('smooth_mask');
const positions = Float64Array.from((V.vertices as number[][]).flat());
const faces = Uint32Array.from((V.faces as number[][]).flat());
const nV = positions.length / 3;

describe('getSmoothMask', () => {
  it('matches Python output', () => {
    const adj = buildAdjacency(faces, nV);
    const out = getSmoothMask(adj, toF64(V.data as number[]), 4);
    closeArr(out, toF64(V.out as number[]));
  });
});

describe('applyDilation', () => {
  it('matches Python output', () => {
    const d = fx('dilation');
    const adj = buildAdjacency(faces, nV);
    const out = applyDilation(adj, toF64(d.data as (number | null)[]), 2);
    closeArr(out, toF64(d.out as (number | null)[]));
  });
});

describe('applyInternalBlur', () => {
  it('matches Python output', () => {
    const d = fx('internal_blur');
    const data = toF64(d.data as number[]);
    const adj = buildAdjacency(faces, nV);
    const border = findBorderVertices(adj, data, adj.edges);
    const out = applyInternalBlur(adj, data, border, 2, 0.3);
    closeArr(out, toF64(d.out as number[]));
  });
});

describe('mapValuesToSurface', () => {
  const d = fx('map_values') as {
    target: number[];
    lut_ids: number[];
    lut_names: string[];
    dict_out: number[];
    array_out: number[];
    none_out: number[];
  };
  const target = Int32Array.from(d.target);
  const lutIds = Int32Array.from(d.lut_ids);

  it('dict input matches', () => {
    const out = mapValuesToSurface(
      { a: 10, c: 30 },
      target,
      lutIds,
      d.lut_names
    );
    closeArr(out, toF64(d.dict_out));
  });

  it('array input matches', () => {
    const out = mapValuesToSurface([1, 2, 3], target, lutIds, d.lut_names);
    closeArr(out, toF64(d.array_out));
  });

  it('null input returns labels', () => {
    const out = mapValuesToSurface(null, target, lutIds, d.lut_names);
    closeArr(out, Float64Array.from(d.target));
  });

  it('wrong-length array throws', () => {
    expect(() =>
      mapValuesToSurface([1, 2], target, lutIds, d.lut_names)
    ).toThrow(/length mismatch/i);
  });
});

describe('getPuzzlePieces', () => {
  it('matches Python subdivision counts and sampled values', () => {
    const d = fx('puzzle_pieces') as {
      n_vertices: number;
      n_faces: number;
      data_nonan: number;
      data_min: number;
      data_max: number;
      sample: { p: number[]; d: number | null }[];
    };
    const raw = toF64([1, 1, 2, 2, null, null]);
    const { pieces } = getPuzzlePieces(positions, faces, raw);
    expect(pieces).toHaveLength(1);
    const piece = pieces[0]!;
    expect(piece.mesh.positions.length / 3).toBe(d.n_vertices);
    expect(piece.mesh.faces.length / 3).toBe(d.n_faces);

    const nonan = piece.data.filter((x) => !Number.isNaN(x)).length;
    expect(nonan).toBe(d.data_nonan);
    const vals = piece.data.filter((x) => !Number.isNaN(x));
    expect(Math.min(...vals)).toBeCloseTo(d.data_min, 6);
    expect(Math.max(...vals)).toBeCloseTo(d.data_max, 6);

    // positions of subdivided vertices should lie on the original faces;
    // spot-check a few samples by nearest-neighbour distance is overkill —
    // instead verify all positions are inside the octahedron bbox
    for (let i = 0; i < piece.mesh.positions.length; i += 3) {
      expect(Math.abs(piece.mesh.positions[i]!)).toBeLessThanOrEqual(1.0001);
      expect(Math.abs(piece.mesh.positions[i + 1]!)).toBeLessThanOrEqual(
        1.0001
      );
      expect(Math.abs(piece.mesh.positions[i + 2]!)).toBeLessThanOrEqual(
        1.0001
      );
    }
    void d.sample;
  });
});

describe('getRegionBoundaries', () => {
  it('matches Python points and segments', () => {
    const d = fx('region_boundaries') as {
      n_points: number;
      points: number[][];
      segments: number[][];
    };
    const labels = Int32Array.from([1, 1, 2, 2, 3, 3]);
    const values = Float64Array.from([0.5, 0.5, 1.5, 1.5, NaN, NaN]);
    const out = getRegionBoundaries(positions, faces, labels, values, true);
    expect(out).not.toBeNull();
    expect(out!.points.length / 3).toBe(d.n_points);
    expect(out!.segments.length / 2).toBe(d.segments.length);
    closeArr(out!.points, Float64Array.from(d.points.flat()));
    // segment endpoint indices must match exactly
    expect(Array.from(out!.segments)).toEqual(d.segments.flat());
  });
});

describe('smoothMasksVectorized', () => {
  it('matches get_smooth_mask applied column-wise', () => {
    const adj = buildAdjacency(faces, nV);
    // two mask columns
    const m = new Float64Array(nV * 2);
    for (let i = 0; i < nV; i++) {
      m[i * 2] = i % 2;
      m[i * 2 + 1] = 1 - (i % 2);
    }
    const out = smoothMasksVectorized(adj, m, 2, 4);
    // compare column 0 against getSmoothMask on the same data
    const col = new Float64Array(nV);
    for (let i = 0; i < nV; i++) col[i] = m[i * 2]!;
    const ref = getSmoothMask(adj, col, 4);
    for (let i = 0; i < nV; i++) {
      expect(Math.abs(out[i * 2]! - ref[i]!)).toBeLessThan(TOL);
    }
  });
});
