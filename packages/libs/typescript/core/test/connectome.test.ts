import { describe, expect, it } from 'vitest';
import type { GlbBrainAtlas, GlbBrainMesh } from '../src/data/glb';
import {
  connectomeEdgePolyline,
  connectomePolylineSegments,
  resolveConnectome,
} from '../src/geometry/connectome';

function mesh(name: string, positions: number[]): GlbBrainMesh {
  return {
    nodeName: name,
    role: 'anatomical_structure',
    regionId: 1,
    name,
    baseName: name,
    hemisphere: 'L',
    system: 'cortical',
    positions: Float32Array.from(positions),
    faces: new Uint32Array(),
    labels: new Int32Array(),
    colors: new Float32Array(),
    nVertices: positions.length / 3,
  };
}

const atlas = {
  metadata: { id: 'test', version: '0.0.1', raw: {} },
  regions: [],
  regionNames: [],
  lut: { ids: [], names: [], colors: [], maxId: 0 },
  structures: [
    mesh('L_test', [0, 0, 0, 10, 20, 30]),
    mesh('R_test', [20, 0, 0]),
  ],
  scaffolds: [],
} as GlbBrainAtlas;

describe('resolveConnectome', () => {
  it('resolves region centroids, endpoint keys, and node values', () => {
    const resolved = resolveConnectome(
      {
        nodes: [
          { name: 'left', region: 'L_test', value: 1 },
          { name: 'right', region: 'R_test', value: 2 },
          { name: 'custom', position: [1, 2, 3] },
        ],
        values: [5],
        edges: [
          { source: 'left', target: 'R_test', value: 0.8 },
          { source: 0, target: 2 },
        ],
      },
      atlas
    );

    expect(resolved.nodes[0]?.position).toEqual([5, 10, 15]);
    expect(resolved.nodes[0]?.value).toBe(5);
    expect(resolved.nodes[1]?.position).toEqual([20, 0, 0]);
    expect(resolved.edges).toHaveLength(2);
    expect(resolved.edges[0]?.sourceIndex).toBe(0);
    expect(resolved.edges[0]?.targetIndex).toBe(1);
    expect(resolved.edges[0]?.value).toBe(0.8);
    expect(resolved.edges[1]?.targetIndex).toBe(2);
  });

  it('derives undirected matrix edges with thresholding and triangular fallback', () => {
    const resolved = resolveConnectome(
      {
        nodes: [
          { name: 'a', position: [0, 0, 0] },
          { name: 'b', position: [10, 0, 0] },
          { name: 'c', position: [0, 10, 0] },
        ],
        matrix: [
          [0, 0.4, Number.NaN],
          [0.9, 0, 0.7],
          [0.6, 0, 0],
        ],
        threshold: 0.5,
      },
      atlas
    );

    // a-b uses the upper triangle (0.4) and is thresholded out;
    // b-c uses 0.7; a-c falls back to the lower triangle (0.6).
    expect(
      resolved.edges.map((edge) => [
        edge.sourceIndex,
        edge.targetIndex,
        edge.value,
      ])
    ).toEqual([
      [0, 2, 0.6],
      [1, 2, 0.7],
    ]);
  });

  it('derives directed matrix edges from every off-diagonal entry', () => {
    const resolved = resolveConnectome(
      {
        nodes: [
          { name: 'a', position: [0, 0, 0] },
          { name: 'b', position: [10, 0, 0] },
        ],
        matrix: [
          [0, 0.4],
          [0.9, 0],
        ],
        directed: true,
      },
      atlas
    );

    expect(
      resolved.edges.map((edge) => [
        edge.sourceIndex,
        edge.targetIndex,
        edge.value,
      ])
    ).toEqual([
      [0, 1, 0.4],
      [1, 0, 0.9],
    ]);
  });

  it('rejects invalid nodes, endpoints, matrices, and geometry settings', () => {
    expect(() =>
      resolveConnectome(
        { nodes: [{ name: 'bad' }], edges: [{ source: 0, target: 0 }] },
        atlas
      )
    ).toThrow(/requires either position or region/);
    expect(() =>
      resolveConnectome(
        {
          nodes: [{ name: 'bad', region: 'missing' }],
          edges: [{ source: 0, target: 0 }],
        },
        atlas
      )
    ).toThrow(/unknown connectome node region/);
    expect(() =>
      resolveConnectome(
        {
          nodes: [
            { name: 'a', position: [0, 0, 0] },
            { name: 'b', position: [1, 0, 0] },
          ],
          edges: [{ source: 0, target: 0 }],
        },
        atlas
      )
    ).toThrow(/two different nodes/);
    expect(() =>
      resolveConnectome(
        {
          nodes: [{ name: 'a', position: [0, 0, 0] }],
          matrix: [[0, 1]],
        },
        atlas
      )
    ).toThrow(/matrix row 0/);
    expect(() =>
      resolveConnectome(
        {
          nodes: [
            { name: 'a', position: [0, 0, 0] },
            { name: 'b', position: [1, 0, 0] },
          ],
          edges: [{ source: 0, target: 1 }],
          curvature: -1,
        },
        atlas
      )
    ).toThrow(/curvature/);
  });

  it('rejects ambiguous region endpoint keys', () => {
    expect(() =>
      resolveConnectome(
        {
          nodes: [
            { region: 'L_test', position: [0, 0, 0] },
            { region: 'L_test', position: [1, 0, 0] },
          ],
          edges: [{ source: 'L_test', target: 1 }],
        },
        atlas
      )
    ).toThrow(/ambiguous/);
  });
});

describe('connectome edge geometry', () => {
  it('returns straight endpoints at zero curvature', () => {
    expect(
      Array.from(connectomeEdgePolyline([0, 0, 0], [10, 0, 0], 0, 12))
    ).toEqual([0, 0, 0, 10, 0, 0]);
    expect(Array.from(connectomePolylineSegments(3))).toEqual([0, 1, 1, 2]);
  });

  it('preserves curved endpoints and bows the midpoint away from the chord', () => {
    const points = connectomeEdgePolyline([-10, 0, 0], [10, 0, 0], 0.5, 16);
    expect(points[0]).toBeCloseTo(-10);
    expect(points[1]).toBeCloseTo(0);
    expect(points[2]).toBeCloseTo(0);
    expect(points[48]).toBeCloseTo(10);
    expect(points[49]).toBeCloseTo(0);
    expect(points[50]).toBeCloseTo(0);
    const mid = 8 * 3;
    expect(Math.hypot(points[mid + 1]!, points[mid + 2]!)).toBeGreaterThan(1);
  });

  it('curves vertical chords centered at the atlas origin', () => {
    const points = connectomeEdgePolyline([0, 0, -10], [0, 0, 10], 0.5, 16);
    const mid = 8 * 3;
    expect(Math.hypot(points[mid]!, points[mid + 1]!)).toBeGreaterThan(1);
  });
});
