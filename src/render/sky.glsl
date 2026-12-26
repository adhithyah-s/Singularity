#ifdef BAKE_MAP
void main(){
  vec2 uv=(coord-.5)*vec2(12.,8.);
  vec2 q=mat2(.91,-.414,.414,.91)*uv;
  float warp=clouds(uv*1.17+21.4);
  float band=q.y+.18+.5*(warp-.5);
  vec2 dustCoord=vec2(q.x, band*2.3)+warp*.57;
  float dust=clouds(dustCoord*1.65+vec2(17,4));
  float lace=clouds(dustCoord*4.7+2.7*dust);
  float filament=pow(max(0.,.95-abs(lace-.47)*3.6),3.);
  float density=pow(max(.0,.35*dust+.65*lace-.24),2.)*exp(-1.5*abs(band));
  vec3 sky=vec3(.009,.016,.036)+.009*warp;
  vec3 gas=mix(vec3(.20,.41,.69),vec3(.84,.48,.26),smoothstep(.38,.78,dust));
  sky+=gas*density*(1.55+filament*.58);
  sky+=vec3(.06,.15,.27)*exp(-abs(band)*1.24)*smoothstep(.22,.78,dust);
  sky*=.45+.55*smoothstep(.17,.48,lace+band*band*.18);
  gl_FragColor=vec4(sky,density);
}
#else
uniform vec2 drift;
uniform vec3 source;
uniform float radius;
uniform float size;
uniform sampler2D nebula;
void main(){
  vec2 uv=p.xy-drift;
  vec4 gas=texture2D(nebula,uv/vec2(12.,8.)+.5);
  vec3 sky=gas.rgb;
  float density=gas.a;
  float dist=length(p.xy);
  float day=smoothstep(-.65,.92,dot(p.xy/max(.01,dist),source.xy/max(.01,length(source.xy))));
  float h=max(0.,dist-radius);
  // Grazing light through the thin outer atmosphere.
  sky+=mix(vec3(.035,.15,.34),vec3(.26,.62,1.),day)
      *(exp(-h*82.)*.81+exp(-h*12.)*.21);
  float grain=hash(floor(uv*970.));
  sky+=(grain-.5)*(.018+density*.25);
  if(size>0. && length(p.xy-source.xy)<size*4.){
    vec2 delta=p.xy-source.xy;
    float h=max(0.,length(delta)/size-1.);
    float angle=atan(delta.y,delta.x);
    float rays=noise2(vec2(55.*angle,h*4.))*.5+noise2(vec2(177.*angle,h*11.))*.28;
    float plume=texture2D(nebula,delta*.24+.5+rays*.01).a*2.+.39;
    sky+=vec3(1.,.43,.09)*(.64+plume*.48)*exp(-h*35.);
    sky+=vec3(1.,.28,.04)*(.12+rays*.31+plume*.33)*exp(-h*5.);
    sky+=vec3(.75,.23,.07)*.26*exp(-h*1.72);
  }
  gl_FragColor=vec4(sky,1.);
}
#endif
