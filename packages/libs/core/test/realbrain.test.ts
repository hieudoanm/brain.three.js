import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getRegionBoundaries } from '../src/geometry/boundaries';
import { tubeFromSegments } from '../src/geometry/tubes';

const A = resolve(__dirname, '../assets/bin');
const rd = (p: string) => readFileSync(resolve(A, p));

describe('real brain boundaries', () => {
  it('produces segments on midthickness+aparc', () => {
    const posL = new Float32Array(
      rd('bmesh_midthickness_L_pos.f32').buffer.slice(0)
    );
    const faceL = new Uint32Array(
      rd('bmesh_midthickness_L_faces.u32').buffer.slice(0)
    );
    const lab = new Int32Array(rd('cortical_aparc_labels.i32').buffer.slice(0));
    const nL = posL.length / 3;
    const labelsL = lab.subarray(0, nL);
    const t0 = Date.now();
    const res = getRegionBoundaries(
      Float64Array.from(posL),
      faceL,
      labelsL,
      null,
      true,
      null
    );
    console.log(
      'ms',
      Date.now() - t0,
      'points',
      res?.points.length,
      'segments',
      res?.segments.length
    );
    expect(res).not.toBeNull();
    expect(res!.segments.length).toBeGreaterThan(1000);
    const geo = tubeFromSegments(res!.points, res!.segments, 0.5, 8);
    console.log(
      'tube verts',
      geo.getAttribute('position').count,
      'idx',
      geo.getIndex()!.count
    );
    expect(geo.getAttribute('position').count).toBeGreaterThan(0);
  }, 120000);
});
