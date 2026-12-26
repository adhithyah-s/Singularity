uniform float layer;
uniform vec2 flow;
uniform sampler2D pattern,turbulence;
varying vec3 dir;
varying float limb;
void main(){
  vec3 p=normalize(dir);
  vec2 uv=vec2(p.x,p.y)+p.z*vec2(.35,.28);
  vec2 field=.5+(uv+vec2(.18,-.12)*(layer-1.))/3.;
  vec2 eddy=texture2D(turbulence,field+flow/3.).gb;
  float warp=eddy.x;
  vec2 filament=uv+.09*warp+.027*eddy.y;
  vec4 gas=texture2D(pattern,vec2(.47+.39*filament.x+layer*.23,.46+.36*filament.y));
  float dust=texture2D(turbulence,field+(filament-uv+.23*flow)/3.).r;
  float angle=atan(p.y,p.x);
  float ridge=limb+.36*(dust-.5)+.12*(gas.r-.5);
  float edge=exp(-abs(ridge)*6.)+.46*exp(-abs(ridge-.28)*34.);
  float thread=pow(.5+.5*sin(82.*ridge+4.*warp),4.);
  float rays=.5+.5*sin(angle*97.+14.*dust);
  float density=.16+.45*thread+.31*rays+.53*gas.g;
  density*=.14+1.7*smoothstep(.28,.76,dust+.28*(gas.r-.5));
  vec3 color=mix(vec3(.08,.29,.95),vec3(.08,1.,.84),smoothstep(.1,.75,abs(p.x)+dust-.39));
  if(layer>0.)color=mix(vec3(.46,.12,.53),vec3(1.,.25,.08),smoothstep(.28,.64,dust));
  if(layer>1.)color*=.47;
  color+=vec3(1.,.72,.42)*pow(edge,3.)*.45;
  gl_FragColor=vec4(color*density*(.085+.94*edge),1.);
}
