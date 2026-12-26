uniform sampler2D ringMap;
uniform vec3 sun,observer,center;
uniform float sunSpread,seconds,angularScale;
varying vec3 p,pole;
varying vec2 coord;
void main(){
  float r=length(coord);
  vec4 profile=texture2D(ringMap,vec2((r-1.)/3.,.5));
  vec3 L=normalize(sun-center),V=normalize(observer-p);
  vec3 q=normalize(p-center)*r;
  float behind=max(0.,-dot(q,L));
  float miss=length(q+behind*L);
  float penumbra=max(.006,behind*sunSpread+.5*fwidth(miss));
  float light=smoothstep(1.-penumbra,1.+penumbra,miss);

  // Two narrow populations of moving ice, sampled in their orbital frames.
  float a=seconds*angularScale/pow(r<2.?1.72:2.21,1.5);
  vec2 ice=mat2(cos(a),-sin(a),sin(a),cos(a))*coord;
  float grain=noise2(ice*174.);
  float resolved=1.-smoothstep(.004,.022,fwidth(r));
  float sparkle=resolved*pow(grain,7.)*1.28;
  float forward=pow(max(0.,dot(-L,V)),6.);
  float grazing=max(.12,abs(dot(pole,V)));
  float alpha=1.-exp(-profile.a*.82/pow(grazing,.52));
  vec3 tint=mix(profile.rgb,vec3(.98,.96,.91),.37*grain*resolved);
  tint*=mix(vec3(.67,.84,1.),vec3(1.16,.94,.76),.5+.5*dot(normalize(q),L));
  vec3 lit=tint*(.79+.31*abs(dot(L,pole))+.34*forward)+sparkle;
  gl_FragColor=vec4(lit*mix(vec3(.105,.19,.31),vec3(1.),light),alpha);
}
