uniform sampler2D nebula;
uniform vec2 drift;
uniform vec2 scale;
vec3 skyColor(vec2 point){
  vec2 uv=point*scale-drift;
  vec4 dust=textureLod(nebula,uv/vec2(12.,8.)+.5,0.);
  vec3 col=dust.rgb*vec3(.65,.76,.96);
  col+=vec3(.024,.038,.067)*exp(-dot(uv,uv)*.31);
  col+=(hash(floor(uv*760.))-.5)*(.012+dust.a*.14);
  return col*(1.-.44*smoothstep(.44,1.54,length(point)));
}
#ifndef LENS_SKY
void main(){gl_FragColor=vec4(skyColor(p.xy),1.);}
#endif
