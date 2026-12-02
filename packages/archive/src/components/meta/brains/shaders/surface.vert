attribute vec3 p;attribute vec3 n;attribute vec4 c;attribute vec4 c2;attribute float e;uniform mat3 R;uniform vec3 C;uniform vec2 S;uniform float mx;varying vec4 vc;varying vec3 vn;varying float ve;
void main(){vec3 q=R*(p-C);vn=R*n;vc=mix(c2,c,mx);ve=e;gl_Position=vec4(q.x*S.x,q.y*S.y,-q.z/400.0,1.0);}
