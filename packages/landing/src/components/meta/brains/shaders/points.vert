attribute vec3 p;attribute vec4 c;attribute float s;uniform mat3 R;uniform vec3 C;uniform vec2 S;uniform float px;uniform vec3 O;uniform float fade;uniform float al;varying vec4 vc;
void main(){vec3 q=R*(p-C);float f=al;if(fade>0.5)f*=smoothstep(-0.15,0.3,normalize(R*(p-O)).z);vc=vec4(c.rgb,c.a*f);
gl_PointSize=max(s*px,2.0);gl_Position=vec4(q.x*S.x,q.y*S.y,-(q.z+0.5*s)/400.0,1.0);}
