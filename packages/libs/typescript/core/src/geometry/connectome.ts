import type { GlbBrainAtlas, GlbBrainMesh } from '../data/glb';

type Vec3 = [number, number, number];

export type ConnectomeColor =
  string | [number, number, number] | [number, number, number, number];

export interface ConnectomeNode {
  /** unique node identifier used by edge endpoints */
  name?: string;
  /** anatomical structure whose centroid supplies the node position when position is omitted */
  region?: string;
  /** atlas-centered anatomical RAS millimetres; overrides region centroid when supplied */
  position?: Vec3;
  value?: number;
  color?: ConnectomeColor;
  radius?: number;
}

export interface ConnectomeEdge {
  /** node index, node name, or unique anatomical region name */
  source: number | string;
  /** node index, node name, or unique anatomical region name */
  target: number | string;
  value?: number;
  color?: ConnectomeColor;
  radius?: number;
  name?: string;
}

export interface ConnectomeOverlay {
  nodes: ConnectomeNode[];
  /** explicit edges; may be combined with matrix-derived edges */
  edges?: ConnectomeEdge[];
  /** square adjacency matrix in node order. Undirected input uses the upper triangle, falling back to the lower triangle. */
  matrix?: ArrayLike<ArrayLike<number>>;
  /** optional node values in node order; overrides per-node values */
  values?: ArrayLike<number>;
  /** minimum absolute matrix weight retained as an edge */
  threshold?: number;
  /** when true, every non-zero off-diagonal matrix entry becomes a directed edge */
  directed?: boolean;
  nodeRadius?: number;
  edgeRadius?: number;
  showNodes?: boolean;
  /** quadratic arc height as a fraction of endpoint distance; 0 renders straight tubes */
  curvature?: number;
  /** segments per curved edge tube */
  curveSegments?: number;
  /** depth-test the network against occluding anatomy; false by default for schematic legibility */
  depthTest?: boolean;
  opacity?: number;
}

export interface ResolvedConnectomeNode {
  index: number;
  name: string | undefined;
  region: string | undefined;
  position: Vec3;
  value: number | undefined;
  color: ConnectomeColor | undefined;
  radius: number | undefined;
}

export interface ResolvedConnectomeEdge {
  sourceIndex: number;
  targetIndex: number;
  a: Vec3;
  b: Vec3;
  name: string | undefined;
  value: number | undefined;
  color: ConnectomeColor | undefined;
  radius: number | undefined;
}

export interface ResolvedConnectome {
  nodes: ResolvedConnectomeNode[];
  edges: ResolvedConnectomeEdge[];
}

function isVec3(position: unknown): position is Vec3 {
  return (
    Array.isArray(position) &&
    position.length === 3 &&
    position.every((value) => Number.isFinite(value))
  );
}

function requirePositive(value: number, what: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`brain.three.js: ${what} must be a positive finite number`);
  }
}

function requireNonNegative(value: number, what: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(
      `brain.three.js: ${what} must be a non-negative finite number`
    );
  }
}

function structureCentroid(structure: GlbBrainMesh): Vec3 {
  if (structure.nVertices === 0) {
    throw new Error(
      `brain.three.js: anatomical structure "${structure.name}" has no vertices`
    );
  }
  let x = 0;
  let y = 0;
  let z = 0;
  for (let index = 0; index < structure.positions.length; index += 3) {
    x += structure.positions[index]!;
    y += structure.positions[index + 1]!;
    z += structure.positions[index + 2]!;
  }
  const count = structure.nVertices;
  return [x / count, y / count, z / count];
}

function resolveNodeIndex(
  nodes: ResolvedConnectomeNode[],
  key: number | string,
  kind: string
): number {
  if (typeof key === 'number') {
    if (!Number.isInteger(key) || key < 0 || key >= nodes.length) {
      throw new Error(
        `brain.three.js: connectome ${kind} index ${key} is out of range`
      );
    }
    return key;
  }
  const matches = nodes
    .filter((node) => node.name === key || node.region === key)
    .map((node) => node.index);
  if (matches.length === 1) return matches[0]!;
  if (matches.length > 1) {
    throw new Error(
      `brain.three.js: connectome ${kind} "${key}" is ambiguous; use unique node names or numeric indices`
    );
  }
  throw new Error(`brain.three.js: unknown connectome ${kind} "${key}"`);
}

function matrixValue(
  matrix: ArrayLike<ArrayLike<number>>,
  row: number,
  column: number
): number | undefined {
  const value = matrix[row]?.[column];
  return value !== undefined && Number.isFinite(value) ? value : undefined;
}

function pushEdge(
  edges: ResolvedConnectomeEdge[],
  nodes: ResolvedConnectomeNode[],
  sourceIndex: number,
  targetIndex: number,
  input: {
    name?: string | undefined;
    value?: number | undefined;
    color?: ConnectomeColor | undefined;
    radius?: number | undefined;
  }
): void {
  const source = nodes[sourceIndex]!;
  const target = nodes[targetIndex]!;
  edges.push({
    sourceIndex,
    targetIndex,
    a: source.position,
    b: target.position,
    name: input.name,
    value: input.value,
    color: input.color,
    radius: input.radius,
  });
}

/** Resolve anatomical region centroids, endpoint keys, node values, and matrix edges. */
export function resolveConnectome(
  overlay: ConnectomeOverlay,
  atlas: GlbBrainAtlas
): ResolvedConnectome {
  if (!overlay.nodes.length) {
    throw new Error('brain.three.js: connectome requires at least one node');
  }
  if (!overlay.edges?.length && overlay.matrix === undefined) {
    throw new Error(
      'brain.three.js: connectome requires explicit edges or an adjacency matrix'
    );
  }
  if (overlay.nodeRadius !== undefined)
    requirePositive(overlay.nodeRadius, 'connectome nodeRadius');
  if (overlay.edgeRadius !== undefined)
    requirePositive(overlay.edgeRadius, 'connectome edgeRadius');
  if (overlay.threshold !== undefined)
    requireNonNegative(overlay.threshold, 'connectome threshold');
  if (overlay.curvature !== undefined)
    requireNonNegative(overlay.curvature, 'connectome curvature');
  if (
    overlay.curveSegments !== undefined &&
    (!Number.isInteger(overlay.curveSegments) ||
      overlay.curveSegments < 1 ||
      overlay.curveSegments > 64)
  ) {
    throw new Error(
      'brain.three.js: connectome curveSegments must be an integer between 1 and 64'
    );
  }
  if (
    overlay.opacity !== undefined &&
    (!Number.isFinite(overlay.opacity) ||
      overlay.opacity < 0 ||
      overlay.opacity > 1)
  ) {
    throw new Error(
      'brain.three.js: connectome opacity must be between 0 and 1'
    );
  }

  const structures = new Map(
    atlas.structures.map((structure) => [structure.name, structure])
  );
  const nodes = overlay.nodes.map((node, index) => {
    let position: Vec3;
    if (node.position !== undefined) {
      if (!isVec3(node.position)) {
        throw new Error(
          `brain.three.js: connectome node ${node.name ?? index} position must contain three finite numbers`
        );
      }
      position = [...node.position];
    } else {
      if (!node.region) {
        throw new Error(
          `brain.three.js: connectome node ${node.name ?? index} requires either position or region`
        );
      }
      const structure = structures.get(node.region);
      if (!structure) {
        throw new Error(
          `brain.three.js: unknown connectome node region "${node.region}"`
        );
      }
      position = structureCentroid(structure);
    }
    if (node.radius !== undefined)
      requirePositive(
        node.radius,
        `connectome node ${node.name ?? index} radius`
      );
    const value = overlay.values?.[index] ?? node.value;
    if (value !== undefined && !Number.isFinite(value)) {
      throw new Error(
        `brain.three.js: connectome node ${node.name ?? index} value must be finite`
      );
    }
    return {
      index,
      name: node.name,
      region: node.region,
      position,
      value,
      color: node.color,
      radius: node.radius,
    } satisfies ResolvedConnectomeNode;
  });

  const edges: ResolvedConnectomeEdge[] = [];
  for (const [index, edge] of (overlay.edges ?? []).entries()) {
    const sourceIndex = resolveNodeIndex(
      nodes,
      edge.source,
      `edge ${index} source`
    );
    const targetIndex = resolveNodeIndex(
      nodes,
      edge.target,
      `edge ${index} target`
    );
    if (sourceIndex === targetIndex) {
      throw new Error(
        `brain.three.js: connectome edge ${index} must connect two different nodes`
      );
    }
    if (edge.radius !== undefined)
      requirePositive(edge.radius, `connectome edge ${index} radius`);
    if (edge.value !== undefined && !Number.isFinite(edge.value)) {
      throw new Error(
        `brain.three.js: connectome edge ${index} value must be finite`
      );
    }
    pushEdge(edges, nodes, sourceIndex, targetIndex, edge);
  }

  if (overlay.matrix !== undefined) {
    const matrix = overlay.matrix;
    if (matrix.length !== nodes.length) {
      throw new Error(
        `brain.three.js: connectome matrix row count (${matrix.length}) must match node count (${nodes.length})`
      );
    }
    for (let row = 0; row < nodes.length; row++) {
      if (matrix[row]?.length !== nodes.length) {
        throw new Error(
          `brain.three.js: connectome matrix row ${row} must contain ${nodes.length} entries`
        );
      }
    }
    const threshold = overlay.threshold ?? 0;
    if (overlay.directed) {
      for (let source = 0; source < nodes.length; source++) {
        for (let target = 0; target < nodes.length; target++) {
          if (source === target) continue;
          const value = matrixValue(matrix, source, target);
          if (
            value === undefined ||
            value === 0 ||
            Math.abs(value) < threshold
          ) {
            continue;
          }
          pushEdge(edges, nodes, source, target, { value });
        }
      }
    } else {
      for (let source = 0; source < nodes.length; source++) {
        for (let target = source + 1; target < nodes.length; target++) {
          const upper = matrixValue(matrix, source, target);
          const lower = matrixValue(matrix, target, source);
          const value = upper ?? lower;
          if (
            value === undefined ||
            value === 0 ||
            Math.abs(value) < threshold
          ) {
            continue;
          }
          pushEdge(edges, nodes, source, target, { value });
        }
      }
    }
  }

  return { nodes, edges };
}

/** Sample a deterministic quadratic arc between two anatomical nodes. */
export function connectomeEdgePolyline(
  a: Vec3,
  b: Vec3,
  curvature: number,
  segments: number
): Float32Array {
  requireNonNegative(curvature, 'connectome curvature');
  if (!Number.isInteger(segments) || segments < 1 || segments > 64) {
    throw new Error(
      'brain.three.js: connectome curve segments must be an integer between 1 and 64'
    );
  }
  if (curvature === 0) return Float32Array.from([...a, ...b]);

  const chord: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const distance = Math.hypot(chord[0], chord[1], chord[2]);
  if (distance < 1e-9) return Float32Array.from([...a, ...b]);
  const chordUnit = chord.map((value) => value / distance) as Vec3;
  const midpoint: Vec3 = [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
  ];

  const orthogonalize = (vector: Vec3): Vec3 => {
    const projection =
      vector[0] * chordUnit[0] +
      vector[1] * chordUnit[1] +
      vector[2] * chordUnit[2];
    return [
      vector[0] - chordUnit[0] * projection,
      vector[1] - chordUnit[1] * projection,
      vector[2] - chordUnit[2] * projection,
    ];
  };
  const normalize = (vector: Vec3): Vec3 | null => {
    const length = Math.hypot(vector[0], vector[1], vector[2]);
    return length > 1e-9
      ? [vector[0] / length, vector[1] / length, vector[2] / length]
      : null;
  };

  let outward = normalize(orthogonalize(midpoint));
  if (!outward) {
    // Pick the cardinal axis least aligned with the chord. Orthogonalizing it
    // cannot degenerate, even when the chord passes exactly through the atlas
    // origin or is parallel to the vertical axis.
    const cardinal: Vec3 =
      Math.abs(chordUnit[0]) <= Math.abs(chordUnit[1]) &&
      Math.abs(chordUnit[0]) <= Math.abs(chordUnit[2])
        ? [1, 0, 0]
        : Math.abs(chordUnit[1]) <= Math.abs(chordUnit[2])
          ? [0, 1, 0]
          : [0, 0, 1];
    outward = normalize(orthogonalize(cardinal));
  }
  outward ??= [1, 0, 0];

  const control: Vec3 = [
    midpoint[0] + outward[0] * curvature * distance,
    midpoint[1] + outward[1] * curvature * distance,
    midpoint[2] + outward[2] * curvature * distance,
  ];
  const points = new Float32Array((segments + 1) * 3);
  for (let step = 0; step <= segments; step++) {
    const t = step / segments;
    const u = 1 - t;
    points[step * 3] = u * u * a[0] + 2 * u * t * control[0] + t * t * b[0];
    points[step * 3 + 1] = u * u * a[1] + 2 * u * t * control[1] + t * t * b[1];
    points[step * 3 + 2] = u * u * a[2] + 2 * u * t * control[2] + t * t * b[2];
  }
  return points;
}

/** Consecutive segment index pairs for a polyline containing pointCount vertices. */
export function connectomePolylineSegments(pointCount: number): Uint32Array {
  if (!Number.isInteger(pointCount) || pointCount < 2) {
    throw new Error(
      'brain.three.js: connectome polyline requires at least two points'
    );
  }
  const segments = new Uint32Array((pointCount - 1) * 2);
  for (let index = 0; index < pointCount - 1; index++) {
    segments[index * 2] = index;
    segments[index * 2 + 1] = index + 1;
  }
  return segments;
}
