varying vec4 vCol; varying float vShape, vSize, vSoft; varying vec2 vDig;
@GLYPH@
void main() {
  if (vShape > 1.5) {
    vec2 g = (gl_PointCoord - 0.5) * vec2(1.0, -1.0) / 0.78;
    g.y /= max(vDig.y, 0.05);
    float a = clamp(0.5 - glyph(g, vDig.x) * vSize * 0.78 * max(vDig.y, 0.35), 0.0, 1.0);
    if (a < 0.004) discard;
    gl_FragColor = vec4(vCol.rgb * vCol.a * a, vCol.a * a);
    return;
  }
  vec2 d = abs(gl_PointCoord * 2.0 - 1.0);
  float r = mix(length(d), pow(pow(d.x, 5.0) + pow(d.y, 5.0), 0.2), vShape);
  float aa = max(min(2.0 / vSize, 0.55), vSoft);
  float a = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (a <= 0.003) discard;
  float core = 1.0 + 0.25 * (1.0 - smoothstep(0.0, 0.6, r)) * (1.0 - vShape);
  gl_FragColor = vec4(vCol.rgb * vCol.a * a * core, vCol.a * a);
}
