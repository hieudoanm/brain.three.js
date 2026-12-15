import * as THREE from 'three';

/**
 * Unlit circular point sprites for the 'sketch' stipple dots.
 * `uPointScale` = viewportHeightPx / (2 * halfHeightWorld); set per view
 * via BrainScene's onBeforeView hook. Diameter is 0.16 mm like the
 * Python pv.Polygon(radius=0.08) discs.
 */
export class SketchDotsMaterial extends THREE.ShaderMaterial {
  constructor(
    color: [number, number, number] = [0.1, 0.1, 0.1],
    opacity = 1.0
  ) {
    super({
      uniforms: {
        uColor: { value: new THREE.Vector3(...color) },
        uPointScale: { value: 100 },
        uDiameter: { value: 0.16 },
        uOpacity: { value: opacity },
      },
      vertexShader: /* glsl */ `
        uniform float uPointScale;
        uniform float uDiameter;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = uDiameter * uPointScale;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          if (dot(d, d) > 0.25) discard;
          gl_FragColor = vec4(uColor, uOpacity);
        }
      `,
      transparent: opacity < 1,
      depthTest: true,
      depthWrite: opacity >= 1,
    });
  }

  setPointScale(scale: number): void {
    this.uniforms.uPointScale!.value = scale;
  }
}
