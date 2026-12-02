float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float glyph(vec2 g, float digit) { // signed distance of an upright "0" or "1" (height 0.85), stroke 0.072
  if (digit < 0.5) return abs(rbox(g, vec2(0.225, 0.425), 0.2)) - 0.072;
  return min(min(seg(g, vec2(0.035, -0.425), vec2(0.035, 0.425)), seg(g, vec2(0.035, 0.425), vec2(-0.165, 0.285))), seg(g, vec2(-0.16, -0.425), vec2(0.23, -0.425))) - 0.072;
}
