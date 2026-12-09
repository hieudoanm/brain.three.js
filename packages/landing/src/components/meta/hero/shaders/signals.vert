attribute vec3 aPos, aNrm; attribute vec4 aK;
uniform mat4 uView, uProj; uniform float uPx, uL, uOn, uMinPx, uSizeK;
varying vec4 vCol; varying float vKind, vSize;
const float PER = 0.9, TRAVEL = 0.48;
void main() {
  vec4 V = uView * vec4(aPos, 1.0);
  float z = -V.z;
  float facing = dot(normalize(mat3(uView) * aNrm), normalize(-V.xyz));
  float e = uL - aK.z;
  float u = e < 0.0 ? 9.0 : mod(e, PER); // seconds since this source last fired
  float h = u / TRAVEL;                  // the light's front along the path: 0 at the source, 1 at the detector
  float kind = aK.x, s = aK.y, a, size;
  vec3 col;
  if (kind < 0.5) {
    float d = h - s;
    float tail = d >= 0.0 ? exp(-d / 0.3) : 0.0;
    float head = exp(-d * d / (2.0 * 0.03 * 0.03));
    float gone = h > 1.0 ? exp(-(h - 1.0) / 0.18) : 1.0;
    float I = (0.85 * tail + 0.6 * head) * gone;
    col = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.86, 0.62), clamp(head * gone, 0.0, 1.0));
    a = 0.13 + 0.87 * clamp(I, 0.0, 1.0);
    size = 1.25 + 0.5 * tail * gone + 1.8 * head * gone;
  } else if (kind < 1.5) {
    float f = u < 0.05 ? u / 0.05 : exp(-(u - 0.05) / 0.2);
    col = vec3(1.0, 0.5, 0.16);
    a = 0.2 + 0.8 * f;
    size = 8.0 + 13.0 * f;
  } else {
    float w = u - TRAVEL;
    float f = w < 0.0 ? 0.0 : w < 0.05 ? w / 0.05 : exp(-(w - 0.05) / 0.26);
    col = vec3(1.0, 0.82, 0.6);
    a = 0.85 * f;
    size = 5.0 + 8.0 * f;
  }
  a *= uOn * smoothstep(-0.1, 0.35, facing);
  float px = size * uPx / z * uSizeK;
  if (px < uMinPx) { a *= px * px / (uMinPx * uMinPx); px = uMinPx; }
  vKind = kind;
  vSize = px;
  vCol = vec4(col, clamp(a, 0.0, 1.0));
  gl_PointSize = a < 0.004 ? 0.0 : px;
  gl_Position = uProj * V;
  gl_Position.z -= 0.003 * gl_Position.w; // the light dips toward the cortex: keep it in front of the occluder
}
