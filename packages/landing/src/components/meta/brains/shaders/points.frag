varying vec4 vc;uniform float sq;
void main(){vec2 d=gl_PointCoord*2.0-1.0;float r=mix(length(d),pow(pow(abs(d.x),5.0)+pow(abs(d.y),5.0),0.2),sq);if(r>1.0||vc.a<0.01)discard;
vec3 col=mix(vc.rgb,vc.rgb*0.3,smoothstep(0.72,0.9,r));float a=vc.a*(1.0-smoothstep(0.88,1.0,r));gl_FragColor=vec4(col*a,a);}
