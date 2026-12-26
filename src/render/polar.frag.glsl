uniform float strength,phase;
varying vec4 veil;
float filament(float n,float a){
  float angle=n*a;
  return sin(angle)*(1.-smoothstep(.8,3.,fwidth(angle)));
}
void main(){
  float a=veil.x,h=veil.y;
  float warp=a+.018*sin(19.*a-phase)+.007*sin(43.*a+phase);
  float rays=.66+.18*filament(63.,warp)+.16*filament(141.,warp)
            +.13*filament(292.,warp)+.1*filament(524.,warp);
  float veilLight=smoothstep(.0,.085,h)*exp(-2.4*h)*(1.-smoothstep(.56,1.,h));
  float edge=exp(-32.*abs(h-.094));
  vec3 base=mix(vec3(.043,1.,.54),vec3(.06,.66,1.),veil.w);
  vec3 glow=mix(base,vec3(.61,.22,1.),smoothstep(.12,.61,h));
  float facing=1.-.75*smoothstep(.035,.18,fwidth(a));
  gl_FragColor=vec4((glow*(1.12+.81*h)*veilLight+vec3(.33,.85,.71)*edge)*rays,
                    veil.z*strength*facing);
}
