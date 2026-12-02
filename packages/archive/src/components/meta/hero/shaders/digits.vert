attribute vec3 aPos, aNrm; attribute vec2 aInfo; attribute vec4 aSeed;
uniform mat4 uView, uProj; uniform float uPx, uGlyph, uMinPx, uT, uCount, uDim, uIeeg, uBz, uDigits;
uniform vec4 uIe[6];
uniform vec4 uInk; uniform vec2 uPart; // ch. 01 merge: device ink (rgb, amount); this brain's share (k of 5, amount)
@BOLD@
varying vec4 vCol; varying vec4 vInv; varying vec3 vGlyph; varying float vSize;
const float TL = @TL@;
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 p = aPos;
  vec4 V = uView * vec4(p, 1.0);
  vec3 n = normalize(mat3(uView) * aNrm);
  vec3 vd = normalize(-V.xyz);
  float facing = dot(n, vd);
  float z = -V.z;
  // ---- device activity on the digits: iEEG bursts near the grid, fMRI voxels where the bore has passed ----
  float aI = 0.0;
  if (uIeeg > 0.0) for (int k = 0; k < 6; k++) {
    float x = fract(uT * 0.85 + uIe[k].w);
    float env = x < 0.22 ? sin(3.14159 * x / 0.22) : 0.0;
    vec3 dd = p - uIe[k].xyz; aI = max(aI, uIeeg * env * exp(-dot(dd, dd) / 300.0));
  }
  vec2 bo = bold(p);
  float aF = step(0.2, bo.x), lv = bo.x;
  // ---- colour: grey digits on the black brain (crowns bright, sulci dim and smaller) ----
  float gyr = smoothstep(0.42, 0.62, aInfo.x);
  vec3 L = normalize(vec3(-0.45, 0.55, 0.70));
  float lam = max(dot(n, L), 0.0);
  float fog = smoothstep(-100.0, 60.0, uBz - z); // the far side recedes
  float shade = (0.72 + 0.28 * lam) * (0.48 + 0.52 * fog);
  float lum = mix(0.2, 1.0, gyr) * shade * (1.0 - uDim);
  if (aInfo.y > 0.5) lum *= 0.85;
  vec3 col = mix(vec3(0.17, 0.20, 0.26), vec3(0.92, 0.945, 0.97), lum);
  float alpha = mix(0.26, 0.95, lum);
  vec3 cI = vec3(0.635, 0.514, 0.949), cF = vec3(0.957, 0.447, 0.714);
  float A = smoothstep(0.05, 0.5, aI);
  col = mix(col, cI * mix(0.7, 1.15, gyr), A);
  col = mix(col, boldCol(bo.x), aF);
  col = mix(col, vec3(0.98, 0.45, 0.68), clamp(bo.y * 1.6, 0.0, 0.95) * (1.0 - aF));
  alpha = mix(alpha, 1.0, max(max(A, aF), clamp(bo.y * 1.3, 0.0, 1.0) * 0.85));
  if (uInk.w > 0.0) { // the digits light in the device's ink (crowns bright, sulci deep)
    float il = mix(0.3, 1.0, gyr) * shade;
    vec3 ic = mix(uInk.rgb * (0.4 + 0.8 * il), mix(uInk.rgb, vec3(1.0), 0.3), 0.5 * smoothstep(0.8, 1.0, il));
    col = mix(col, ic, uInk.w);
    alpha = mix(alpha, mix(0.6, 1.0, il), uInk.w);
  }
  if (uPart.y > 0.0) alpha *= mix(1.0, abs(floor(h11(aSeed.z * 613.0 + 5.1) * 5.0) - uPart.x) < 0.5 ? 1.0 : 0.0, uPart.y);
  alpha *= smoothstep(0.10, 0.40, facing) * uDigits;
  alpha *= 1.0 - smoothstep(uCount * 0.82, uCount, aSeed.w * 20000.0); // density follows the zoom (FPS prefix)
  // ---- flips: calm base clock, faster under activity ----
  float id = aSeed.z * 997.0;
  bool fast = max(A, max(aF, bo.y)) > 0.1 + 0.55 * aSeed.y;
  float Nf = fast ? (40.0 + floor(aSeed.x * 40.0)) : (4.0 + floor(aSeed.x * 6.0));
  float ph = uT / TL * Nf + aSeed.y; float k = floor(ph); float fr = ph - k;
  float salt = fast ? 53.7 : 11.3;
  float d1 = step(0.5, h11(id + mod(k, Nf) * 7.13 + salt)), d0 = step(0.5, h11(id + mod(k - 1.0, Nf) * 7.13 + salt));
  float fd = fast ? 0.055 : 0.13; float uu = fr * (TL / Nf) / fd; float sq = 1.0; float dg = d1;
  if (d1 != d0 && uu < 1.0) { sq = abs(1.0 - 2.0 * uu); dg = uu < 0.5 ? d0 : d1; }
  // ---- glyph frame: printed on the local surface plane (40 %), upright on screen ----
  vec3 v3 = vec3(0.0, 1.0, 0.0) - n * n.y; float lv3 = length(v3); v3 = lv3 > 1e-3 ? v3 / lv3 : vec3(0.0, 0.0, 1.0); vec3 u3 = cross(v3, n);
  mat2 M = mat2(mix(vec2(1.0, 0.0), u3.xy, 0.4), mix(vec2(0.0, 1.0), v3.xy, 0.4));
  float det = M[0][0] * M[1][1] - M[1][0] * M[0][1]; det = sign(det + 1e-6) * max(abs(det), 0.12);
  float size = mix(0.62, 1.0, gyr) * (1.0 + 0.25 * max(A, aF) + 0.15 * clamp(bo.y, 0.0, 1.0));
  float H = max(uGlyph * uPx / z * size, uMinPx);
  alpha *= smoothstep(1.6, 2.6, 0.6 * length(M[0]) * H / (uMinPx / 5.0));
  vInv = vec4(M[1][1], -M[1][0], -M[0][1], M[0][0]) / (det * H);
  float ex = 0.36 * abs(M[0][0]) + 0.58 * abs(M[1][0]), ey = 0.36 * abs(M[0][1]) + 0.58 * abs(M[1][1]);
  vSize = 2.0 * max(ex, ey) * H + 2.0;
  vGlyph = vec3(dg, sq, H);
  vCol = vec4(col, alpha);
  if (alpha < 0.01) vSize = 0.0;
  gl_PointSize = vSize;
  gl_Position = uProj * V;
  gl_Position.z -= 0.001 * gl_Position.w;
}
