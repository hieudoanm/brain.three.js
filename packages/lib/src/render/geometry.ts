import * as THREE from 'three';
import { computeVertexNormals } from '../geometry/normals';

export interface SurfaceMesh {
  positions: Float64Array | Float32Array;
  faces: Uint32Array;
  /** per-vertex RGBA colors, length n*4 */
  colors: Float32Array;
  /** optional per-vertex scalar mask for clip discard */
  mask?: Float32Array;
}

/** Build a BufferGeometry for the custom ShaderMaterial (aColor/aMask). */
export function makeGeometry(mesh: SurfaceMesh): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      mesh.positions instanceof Float32Array
        ? mesh.positions
        : Float32Array.from(mesh.positions),
      3
    )
  );
  geo.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      computeVertexNormals(mesh.positions, mesh.faces),
      3
    )
  );
  geo.setAttribute('aColor', new THREE.BufferAttribute(mesh.colors, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.faces, 1));
  if (mesh.mask) {
    geo.setAttribute('aMask', new THREE.BufferAttribute(mesh.mask, 1));
  }
  return geo;
}
