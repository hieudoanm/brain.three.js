varying vec3 vN, vV, vP;
@BOLD@
void main() {
  vec3 N = normalize(vN), V = normalize(-vV);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float dif = max(dot(N, L), 0.0);
  vec2 bo = bold(vP);
  vec3 col = vec3(0.0);
  if (bo.x + bo.y > 0.003) {
    col = mix(col, boldCol(bo.x) * (0.75 + 0.25 * dif) * 0.45, step(0.22, bo.x) * 0.8);
    col += vec3(0.85, 0.18, 0.45) * bo.y * 0.32 * 0.8;
  }
  gl_FragColor = vec4(col, 1.0);
}
