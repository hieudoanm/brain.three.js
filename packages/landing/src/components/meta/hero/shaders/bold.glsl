uniform vec4 uFr[12]; uniform vec4 uFq[12]; uniform float uFt, uFon, uScan;
float hb(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec2 bold(vec3 p) {
  vec3 cell = floor(p / 4.5), vc = (cell + 0.5) * 4.5;
  float core = 0.0, halo = 0.0;
  for (int k = 0; k < 12; k++) {
    float u = uFt - uFr[k].w;
    if (u <= 0.0) continue;
    float e = (u * u / 0.49) * exp(2.0 - 2.0 * u / 0.7); // BOLD-like: up in ~0.7 s, slower down
    float R = uFq[k].x * (0.55 + 0.9 * smoothstep(0.0, 1.2, u)); // the patch spreads
    float a = uFq[k].y * e;
    float dd = length(vc - uFr[k].xyz);
    core = max(core, a * smoothstep(R, R * 0.12, dd));
    vec3 d2 = p - uFr[k].xyz;
    halo = max(halo, a * exp(-dot(d2, d2) / (2.0 * R * R * 1.15)));
  }
  core *= 0.88 + 0.24 * hb(cell);
  float reveal = smoothstep(uScan - 5.0, uScan + 5.0, vc.z) * uFon;
  return vec2(core, halo) * reveal;
}
vec3 boldCol(float core) { // three flat voxel levels: deep pink -> fMRI ink -> warm red-pink core
  float lv = floor(clamp((core - 0.22) / 0.24, 0.0, 2.99)) / 2.0;
  return lv < 0.25 ? vec3(0.62, 0.10, 0.40) : lv < 0.75 ? vec3(0.96, 0.36, 0.62) : vec3(1.0, 0.52, 0.52);
}
