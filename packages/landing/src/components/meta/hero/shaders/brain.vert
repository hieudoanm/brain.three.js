attribute vec3 aPA, aPB, aNA, aNB; attribute vec4 aMA, aMB, aR;
uniform mat4 uView, uProj; uniform vec3 uC; uniform float uProg, uTA, uTB, uT, uPx, uFocus, uDof, uMinPx, uSizeK, uGlyphPx, uGlyphMin;
uniform vec2 uNeck, uSwirl; uniform vec3 uBore; uniform float uVox; // bore centre z, scanned-above z, glass amount; voxel fade
uniform float uFade; // ch. 01 merge: the head dissolves (0..1)
uniform vec4 uCol[24]; uniform vec4 uAux[24]; uniform vec4 uGain[24];
varying vec4 vCol; varying float vShape, vSize, vSoft; varying vec2 vDig;
const float PI = 3.14159265, TL = @TL@;
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float bandpass(float x, float w) { return exp(-x * x / (2.0 * w * w)); }
bool isBore(float r) { return r > 21.5 && r < 23.5; }
float signal(float ri, vec4 m, vec3 p, float lt) {
  if (ri > 3.5 && ri < 6.5) { // EEG: alpha-burst envelopes, posterior-dominant, travelling forward
    float ph = 6.2832 * 0.62 * lt - 0.05 * (p.y + 18.0);
    return smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(ph)) * (0.3 + 0.7 * (1.0 - m.y));
  }
  if (ri > 6.5 && ri < 8.5) return abs((m.y * 2.0 - 1.0) * sin(6.2832 * 0.6 * lt + 0.6)) * 1.3; // MEG: dipolar field
  if (ri > 8.5 && ri < 13.5) { // iEEG: sparse local high-frequency bursts
    float x = fract(lt * (0.8 + 1.6 * m.y) + m.w * 7.13);
    return (x < 0.16 ? sin(PI * x / 0.16) : 0.0) * (0.35 + 0.65 * m.y);
  }
  if (ri > 13.5 && ri < 14.5) return m.y * smoothstep(0.2, 1.4, lt); // fMRI voxels: slow BOLD
  if (ri > 14.5 && ri < 19.5) { // fNIRS
    if (ri > 18.5) { float x = fract(lt * 0.8 - m.y + m.w); x = min(x, 1.0 - x); return bandpass(x, 0.07) + 0.15 * (0.5 + 0.5 * sin(1.6 * lt + m.w * 6.28)); }
    return 0.5 + 0.5 * sin(1.4 * lt + m.w * 6.28);
  }
  return 0.0;
}
void main() {
  float D = 0.62;
  float u = clamp((uProg - aMB.z * (1.0 - D)) / D, 0.0, 1.0);
  float e = u < 0.5 ? 4.0 * u * u * u : 1.0 - pow(-2.0 * u + 2.0, 3.0) / 2.0;
  float ra = aMA.x, rb = aMB.x;
  vec3 A = aPA, B = aPB;
  if (isBore(ra)) A.z += uBore.x;
  if (isBore(rb)) B.z += uBore.x;
  vec3 P = mix(A, B, e);
  float L = length(B - A), bump = sin(PI * e);
  if (L > 0.3) {
    vec3 mid = 0.5 * (A + B) - uC;
    vec3 o = normalize(mid + vec3(0.0, 0.0, 1e-3));
    P += o * min(0.42 * L, 38.0) * (0.55 + 0.7 * aR.x) * bump;
    float ang = (uSwirl.x + (aR.y - 0.5) * uSwirl.y) * bump * smoothstep(4.0, 70.0, L);
    vec3 q = P - uC; float cs = cos(ang), sn = sin(ang);
    P = uC + vec3(cs * q.x - sn * q.y, sn * q.x + cs * q.y, q.z);
    P += vec3(sin(e * 5.0 + aR.x * 40.0), sin(e * 4.3 + aR.y * 40.0), sin(e * 5.7 + aR.z * 40.0)) * 2.6 * bump * smoothstep(2.0, 30.0, L);
  }
  float vis = 1.0; // ch. 01 merge: each point drifts outward a little and fades at its own moment
  if (uFade > 0.0) {
    float th = 0.15 + 0.7 * aR.z;
    vis = 1.0 - smoothstep(th - 0.15, th + 0.15, uFade);
    P += normalize(P - uC + vec3(1e-3)) * (5.0 + 9.0 * aR.x) * smoothstep(th - 0.2, th + 0.25, uFade);
  }
  float ec = smoothstep(0.15, 0.85, e);
  vec4 cA = uCol[int(ra + 0.5)], cB = uCol[int(rb + 0.5)];
  vec4 xA = uAux[int(ra + 0.5)], xB = uAux[int(rb + 0.5)];
  vec4 gA = uGain[int(ra + 0.5)], gB = uGain[int(rb + 0.5)];
  float hidA = (ra > 20.5 && ra < 21.5) ? 1.0 : 0.0, hidB = (rb > 20.5 && rb < 21.5) ? 1.0 : 0.0;
  if (hidA > 0.5 && hidB < 0.5) { cA.rgb = cB.rgb; xA = vec4(xB.xyz, xB.w); }
  if (hidB > 0.5 && hidA < 0.5) { cB.rgb = cA.rgb; xB = vec4(xA.xyz, xA.w); }
  float sA = signal(ra, aMA, A, uTA), sB = signal(rb, aMB, B, uTB);
  vec3 col = mix(cA.rgb, cB.rgb, ec);
  float alpha = mix(cA.a * (1.0 + gA.x * sA), cB.a * (1.0 + gB.x * sB), cB.a < 0.001 ? smoothstep(0.55, 1.0, e) : ec);
  float size = mix(xA.x * (1.0 + gA.y * sA), xB.x * (1.0 + gB.y * sB), ec);
  float shape = mix(xA.y, xB.y, step(0.5, ec));
  // fMRI voxels: brighter pink as BOLD rises; only where the bore has already passed
  float vA = (ra > 13.5 && ra < 14.5) ? 1.0 : 0.0, vB = (rb > 13.5 && rb < 14.5) ? 1.0 : 0.0;
  float act = mix(vA * sA, vB * sB, ec);
  col = mix(col, vec3(0.957, 0.447, 0.714), clamp(act, 0.0, 1.0));
  alpha *= mix(1.0, smoothstep(uBore.y - 6.0, uBore.y + 6.0, P.z) * uVox, mix(vA, vB, ec));
  // facing / silhouette
  vec4 V = uView * vec4(P, 1.0);
  vec3 N = normalize(mix(aNA, aNB, e) + vec3(1e-4));
  float f = dot(mat3(uView) * N, normalize(-V.xyz));
  float fac = mix(xA.z, xB.z, ec), rim = mix(xA.w, xB.w, ec);
  alpha *= 1.0 - fac * (1.0 - smoothstep(-0.3, 0.5, f));
  float rimT = pow(1.0 - abs(f), 3.0);
  alpha *= 1.0 + rim * rimT * (1.0 - abs(f));
  size *= 1.0 + 0.3 * rim * rimT;
  // the scalp: neck fade; glass above the bore (only the silhouette stays)
  float wsA = (ra < 0.5 || (ra > 19.5 && ra < 20.5)) ? 1.0 : 0.0, wsB = (rb < 0.5 || (rb > 19.5 && rb < 20.5)) ? 1.0 : 0.0;
  float ws = mix(wsA, wsB, ec);
  float nk = P.z - (uNeck.x + uNeck.y * P.y);
  alpha *= mix(1.0, smoothstep(2.0, 34.0, nk), ws);
  float glassW = uBore.z * smoothstep(uBore.y - 8.0, uBore.y + 8.0, P.z) * ws;
  alpha *= mix(1.0, 0.05 + 1.5 * rimT, glassW);
  col = mix(col, mix(col, vec3(1.0, 0.75, 0.88), 0.35), glassW);
  // digits (particles landed on the brain): calm flips
  float dg = 0.0, sq = 1.0;
  if (shape > 1.5) {
    float id = aR.w * 997.0, Nf = 4.0 + floor(aR.x * 6.0);
    float ph = uT / TL * Nf + aR.y; float k = floor(ph), fr = ph - k;
    float d1 = step(0.5, h11(id + mod(k, Nf) * 7.13 + 11.3)), d0 = step(0.5, h11(id + mod(k - 1.0, Nf) * 7.13 + 11.3));
    float uu = fr * (TL / Nf) / 0.13; dg = d1;
    if (d1 != d0 && uu < 1.0) { sq = abs(1.0 - 2.0 * uu); dg = uu < 0.5 ? d0 : d1; }
    float g = mix(aMA.y, aMB.y, step(0.5, ec));
    float gy = smoothstep(0.42, 0.62, g); // grey digits like the black digit brain (crowns bright, sulci dim)
    vec3 grey = mix(vec3(0.17, 0.20, 0.26), vec3(0.92, 0.945, 0.97), mix(0.2, 1.0, gy));
    float wd = mix((ra > 1.5 && ra < 2.5) ? 1.0 : 0.0, (rb > 1.5 && rb < 2.5) ? 1.0 : 0.0, step(0.5, ec));
    col = mix(col, grey, wd);
    alpha *= mix(1.0, smoothstep(0.1, 0.4, f) * mix(0.3, 0.85, gy), wd);
  }
  vDig = vec2(dg, sq);
  // depth: a soft fall-off behind the focal plane, depth of field by size and alpha
  float z = -V.z;
  alpha *= mix(1.0, 0.55, smoothstep(-40.0, 110.0, z - uFocus));
  float px = size * uPx / z * uSizeK;
  if (shape > 1.5) px = max(uGlyphPx * uPx / z, uGlyphMin) / 0.66;
  float dz = (z - uFocus) / uFocus;
  float coc = shape > 1.5 ? 0.0 : uDof * (0.6 * max(0.0, -dz - 0.03) + max(0.0, dz - 0.03));
  float ps = px + coc;
  alpha *= pow(px / ps, 1.6);
  if (ps < uMinPx) { alpha *= (ps * ps) / (uMinPx * uMinPx); ps = uMinPx; }
  vShape = shape;
  vSize = ps;
  vSoft = clamp(coc / ps, 0.0, 0.8);
  vCol = vec4(col, clamp(alpha * vis, 0.0, 1.0));
  gl_PointSize = ps;
  gl_Position = uProj * V;
  gl_Position.z -= 0.0015 * gl_Position.w; // a hair in front of the occluder
}
