attribute vec3 p, n; uniform mat4 uView, uProj; varying vec3 vN, vV, vP;
void main() { vec4 V = uView * vec4(p, 1.0); vV = V.xyz; vN = mat3(uView) * n; vP = p; gl_Position = uProj * V; }
