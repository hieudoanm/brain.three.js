varying vec4 vCol; varying float vKind, vSize;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  if (r > 1.0) discard;
  float a = vKind < 0.5 ? 1.0 - smoothstep(max(0.2, 1.0 - 3.0 / vSize), 1.0, r) // a soft dot
                        : exp(-r * r * 6.0) + 0.9 * exp(-r * r * 60.0);         // a glow with a hot core
  vec3 c = vKind < 0.5 ? vCol.rgb : mix(vCol.rgb, vec3(1.0, 0.96, 0.9), exp(-r * r * 40.0));
  gl_FragColor = vec4(c * vCol.a * a, 0.0);
}
