varying vec4 vCol; varying vec4 vInv; varying vec3 vGlyph; varying float vSize;
@GLYPH@
void main() {
  vec2 o = (gl_PointCoord - 0.5) * vSize; o.y = -o.y;
  vec2 g = vec2(dot(vInv.xy, o), dot(vInv.zw, o));
  float sq = max(vGlyph.y, 0.05); g.y /= sq;
  if (abs(g.x) > 0.42 || abs(g.y) > 0.6) discard;
  float a = clamp(0.5 - glyph(g, vGlyph.x) * vGlyph.z * max(sq, 0.35), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb, 1.0) * (vCol.a * a);
}
