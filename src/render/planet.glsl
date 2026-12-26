#ifdef BAKE_MAP
vec4 climate(vec2 uv){
  uv=mat2(.955,-.296,.296,.955)*uv;
  // Distort the weather bands twice to draw eddies along their boundaries.
  vec2 field=vec2(uv.x*2.,uv.y*4.);
  float land=clouds(uv*3.8+18.1);
  float flow=clouds(field+land*.42);
  vec2 wind=vec2(flow*.84,land*.53);
  float vapor=clouds(field*2.7+wind*3.1);
  float mist=clouds(uv*vec2(24.,43.)+vec2(vapor,flow)*4.);
  float detail=noise2(uv*390.);
  float weather=smoothstep(.42,.77,.54*vapor+.34*mist+.12*detail);
  // Preserve elevation so each world can choose its own sea level and relief.
  return vec4(land,weather,mist,detail);
}
void main(){
  vec2 a=(coord-.5)*vec2(6.2831853,3.14159265);
  vec3 n=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
  // Overlap the longitude map with local projections at its seam and poles.
  float polar=smoothstep(.84,.96,abs(n.y));
  float seam=smoothstep(.48,.84,-n.z);
  vec4 field=vec4(0.);
  if(max(seam,polar)<1.) field=climate(vec2(atan(n.x,n.z),asin(n.y)));
  if(seam>0.) field=mix(field,climate(vec2(-n.x,n.y)*1.18+3.7),seam);
  if(polar>0.) field=mix(field,climate(n.xz+6.7*n.y),polar);
  gl_FragColor=field;
}
#else
uniform vec3 eye;
uniform float lens;
void main(){
  vec3 n=normalize(p);
  vec3 view=normalize(eye-p*lens);
  vec3 L=normalize(sun);
  float mu=clamp(dot(n,view),0.,1.);
  float ndl=dot(n,L);
  float day=smoothstep(-.17,.33,ndl);
  float edge=pow(1.-mu,3.);
  vec3 local=surfaceFrame*n;
  vec4 field=climateAt(local);
  float mist=field.z,detail=field.w,glint;
  float transmission=ringLight(local,L);
  float daylight=pow(clamp(ndl,0.,1.),.62)*transmission;
  vec3 pigment=oceanWorld(n,view,L,local,field,glint);
  vec3 color=vec3(.006,.012,.027)+pigment*vec3(.065,.105,.17)*(.45+.55*mu);
  color+=pigment*vec3(1.45,1.23,1.01)*daylight*(.8+.32*detail);
  // Mineral-blue twilight, reflected skylight on the unlit limb and a gold terminator.
  color+=vec3(.045,.18,.34)*exp(-abs(ndl+.02)*7.)*(.55+mist);
  color+=vec3(.055,.15,.29)*edge*(1.-day)*(.5+mist);
  color+=vec3(.24,.59,.88)*edge*(.21+day*.9);
  color+=vec3(.59,.74,.82)*pow(1.-mu,11.)*day;
  color+=vec3(.28,.51,.79)*field.g*exp(-abs(ndl+.014)*11.)*(1.-mu);
  vec3 tangent=L-view*dot(L,view);
  float hot=pow(max(0.,dot(n,normalize(tangent+.018*view))),13.)*smoothstep(.07,.45,length(tangent));
  color=mix(color,color*vec3(1.5,.99,.65)+vec3(.24,.066,.006),hot);
  color+=vec3(1.,.73,.41)*glint*transmission+aurora(local,ndl,mu);
  gl_FragColor=vec4(color,1.);
}
#endif
