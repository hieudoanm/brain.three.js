import * as THREE from 'three';
import type { StyleName } from './types';

/**
 * Surface material porting yabplot's style presets (scene.py
 * get_shading_preset + SHADERS). Lighting is evaluated in view space,
 * matching VTK's normalVCVSOutput convention (z toward camera).
 *
 * Styles:
 *  0 lit     — default/matte/sculpted/glossy (ambient+diffuse+specular)
 *  1 flat    — unlit vertex colours (flat, sketch)
 *  2 toon    — two-step cartoon shading
 *  3 soft    — darkens toward folds/edges, no light direction
 *  4 glass   — rim-darkened translucent (context meshes)
 */

export const STYLE_MODE: Record<StyleName | 'glass', number> = {
  default: 0,
  matte: 0,
  sculpted: 0,
  glossy: 0,
  flat: 1,
  sketch: 1,
  toon: 2,
  soft: 3,
  glass: 4,
};

export interface ShadingParams {
  ambient: number;
  diffuse: number;
  specular: number;
  specularPower: number;
}

/** get_shading_preset port (lighting flag folded into the mode). */
export function getShadingPreset(style: StyleName | 'glass'): ShadingParams {
  switch (style) {
    case 'matte':
      return { ambient: 0.82, diffuse: 0.2, specular: 0, specularPower: 0 };
    case 'sculpted':
      return { ambient: 0.46, diffuse: 0.6, specular: 0.05, specularPower: 10 };
    case 'glossy':
      return { ambient: 0.46, diffuse: 0.6, specular: 0.3, specularPower: 30 };
    case 'flat':
    case 'sketch':
      return { ambient: 1, diffuse: 0, specular: 0, specularPower: 0 };
    case 'soft':
    case 'toon':
      return { ambient: 1, diffuse: 0, specular: 0, specularPower: 0 };
    default:
      return { ambient: 0.65, diffuse: 0.4, specular: 0, specularPower: 15 };
  }
}

export interface SurfaceMaterialOptions {
  style: StyleName | 'glass';
  opacity?: number;
  /** 0 = no clipping, 1 = keep mask<=0.5 (base layer), 2 = keep mask>=0.5 (data layer) */
  clipMode?: 0 | 1 | 2;
  side?: THREE.Side;
  transparent?: boolean;
}

const VERT = /* glsl */ `
  attribute vec4 aColor;
  #ifdef USE_MASK
    attribute float aMask;
  #endif
  varying vec3 vColor;
  varying vec3 vViewNormal;
  #ifdef USE_MASK
    varying float vMask;
  #endif
  void main() {
    vColor = aColor.rgb;
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vViewNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
    #ifdef USE_MASK
      vMask = aMask;
    #endif
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying vec3 vViewNormal;
  #ifdef USE_MASK
    varying float vMask;
  #endif
  uniform float uAmbient;
  uniform float uDiffuse;
  uniform float uSpecular;
  uniform float uSpecPower;
  uniform float uOpacity;
  uniform int uStyle; // 0 lit, 1 flat, 2 toon, 3 soft, 4 glass
  uniform float uClipMode; // 0 none, 1 discard mask>0.5, 2 discard mask<0.5

  void main() {
    #ifdef USE_MASK
      if (uClipMode > 0.5 && uClipMode < 1.5 && vMask > 0.5) discard;
      if (uClipMode > 1.5 && vMask < 0.5) discard;
    #endif

    vec3 n = normalize(vViewNormal);
    if (!gl_FrontFacing) n = -n;

    vec3 col;
    if (uStyle == 1) {
      col = vColor;
    } else if (uStyle == 2) {
      // toon: two steps of shadow, light from the upper left
      float light = dot(n, normalize(vec3(-0.35, 0.45, 1.0)));
      float shade = 0.80
        + 0.11 * smoothstep(0.335, 0.365, light)
        + 0.09 * smoothstep(0.665, 0.695, light);
      col = vColor * shade;
    } else if (uStyle == 3) {
      // soft: darker where the surface turns away
      col = vColor * mix(0.5, 1.0, smoothstep(0.0, 0.85, abs(n.z)));
    } else if (uStyle == 4) {
      // glass: clear middle, darker rim
      float rim = pow(1.0 - abs(n.z), 2.5);
      float alpha = min(uOpacity * (0.2 + 3.7 * rim), 1.0);
      gl_FragColor = vec4(0.5 * vColor, alpha);
      return;
    } else {
      // lit styles: view-space headlight
      vec3 L = normalize(vec3(-0.35, 0.45, 1.0));
      float ndl = max(dot(n, L), 0.0);
      col = vColor * (uAmbient + uDiffuse * ndl);
      if (uSpecular > 0.0) {
        vec3 V = vec3(0.0, 0.0, 1.0); // toward camera in view space
        vec3 H = normalize(L + V);
        col += uSpecular * pow(max(dot(n, H), 0.0), uSpecPower);
      }
    }
    gl_FragColor = vec4(col, uOpacity);
  }
`;

export function makeSurfaceMaterial(
  opts: SurfaceMaterialOptions
): THREE.ShaderMaterial {
  const p = getShadingPreset(opts.style);
  const mode = STYLE_MODE[opts.style];
  const defines: Record<string, string> = {};
  if (opts.clipMode) defines.USE_MASK = '';
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    side: opts.side ?? THREE.FrontSide,
    transparent:
      opts.transparent ?? (opts.style === 'glass' || (opts.opacity ?? 1) < 1),
    depthWrite: !(opts.style === 'glass'),
    uniforms: {
      uAmbient: { value: p.ambient },
      uDiffuse: { value: p.diffuse },
      uSpecular: { value: p.specular },
      uSpecPower: { value: p.specularPower },
      uOpacity: { value: opts.opacity ?? 1 },
      uStyle: { value: mode },
      uClipMode: { value: opts.clipMode ?? 0 },
    },
  });
}
