varying vec4 vc;varying vec3 vn;varying float ve;uniform float shell;
void main(){vec3 N=normalize(vn);
if(shell>0.5){if(N.z<0.0)discard;float rim=pow(1.0-N.z,3.0),am=0.55*vc.a*(1.0-0.6*ve),ag=(0.014+0.4*rim)*(1.0-ve);
float a=clamp(am+ag,0.0,1.0);vec3 col=(vc.rgb*am+vec3(0.71,0.75,0.82)*ag)/max(a,1e-3);gl_FragColor=vec4(col*a,a);return;}
N*=sign(N.z+1e-6);vec3 L=normalize(vec3(-0.35,0.45,1.0));float d=max(dot(N,L),0.0);
float sh=0.52+0.48*pow(d,0.9);float sp=0.06*pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.0),24.0);
gl_FragColor=vec4(vc.rgb*sh+sp,1.0);}
