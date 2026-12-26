uniform sampler2D climateMap;
uniform mat3 surfaceFrame;
uniform float weatherTime;
uniform sampler2D ringMap;
uniform float sunSpread;

// Intersect the ray towards the star with Pelagos's equatorial plane.
// The stellar disk and pixel footprint both blur unresolved gaps.
float ringLight(vec3 local,vec3 L){
  vec3 ray=surfaceFrame*L;
  float angle=abs(ray.y);
  float t=-local.y/(angle<.0001?.0001:ray.y);
  float r=length(local.xz+t*ray.xz);
  float width=max(fwidth(r),abs(t)*sunSpread/max(.25,angle));
  float lod=log2(max(1.,width*float(textureSize(ringMap,0).x)/3.));
  float depth=textureLod(ringMap,vec2((r-1.)/3.,.5),lod).a;
  float shade=1.-exp(-depth*.86/max(.22,angle));
  return 1.-shade*smoothstep(.005,.045,angle)*step(0.,t)*(1.-smoothstep(3.65,4.,r));
}

vec4 surfaceMap(sampler2D source,vec3 local){
  vec2 uv=vec2(atan(local.x,local.z),asin(clamp(local.y,-1.,1.)))/vec2(6.2831853,3.14159265)+.5;
  // Longitude wraps. Use the short distance across the seam for mip selection.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  return textureGrad(source,uv,dx,dy);
}
vec4 climateAt(vec3 local){
  return surfaceMap(climateMap,local);
}

// Intersect two thin shells above the terrain. High cirrus overtakes the
// lower layer, with slower winds at the poles and parallax at the limb.
float vaporAt(vec3 n,vec3 view,float height,float wind){
  float mu=max(0.,dot(n,view));
  vec3 air=surfaceFrame*normalize(n+view*(sqrt(mu*mu+height*(2.+height))-mu));
  // Steady advection plus bounded shear keeps old scenes from stretching
  // the original weather field into increasingly thin stripes.
  float phase=weatherTime*wind;
  float drift=.83*phase-.31*sin(phase*2.)*air.y*air.y;
  air.xz=mat2(cos(drift),sin(drift),-sin(drift),cos(drift))*air.xz;
  return climateAt(air).g;
}
float cloudCover(vec3 n,vec3 view){
  float storm=vaporAt(n,view,.009,.028);
  float cirrus=vaporAt(n,view,.021,.051);
  return .83*storm+.32*cirrus*(1.-storm);
}

// Convert the height gradient to a tangent-space slope. Attenuate unresolved
// relief in the orbital view and where footprints widen at grazing angles.
float relief(vec3 n,vec3 light,float h){
  vec3 dx=dFdx(n),dy=dFdy(n);
  vec3 u=cross(dy,n),v=cross(n,dx);
  float det=dot(dx,u);
  vec3 slope=(u*dFdx(h)+v*dFdy(h))*sign(det)/max(1e-8,abs(det));
  float fade=1.-smoothstep(.008,.07,max(length(dx),length(dy)));
  return 1.-clamp(dot(slope,light)*fade,-.44,.57);
}

vec3 oceanWorld(vec3 n,vec3 V,vec3 L,vec3 local,vec4 field,out float glint){
  float h=field.r+.086*(field.b-.5)+.035*(field.a-.5);
  float shore=.008+min(.055,.55*fwidth(h));
  float land=smoothstep(.553-shore,.553+shore,h);
  float shoal=smoothstep(.455,.557,h);
  float peaks=smoothstep(.595,.72,h+.075*(field.b-.5));
  float polar=smoothstep(.815,.944,abs(local.y)+.16*(field.r-.5));
  vec3 water=mix(vec3(.012,.073,.205),vec3(.016,.52,.56),shoal*shoal);
  vec3 soil=mix(vec3(.64,.49,.275),vec3(.085,.29,.18),smoothstep(.551,.586,h));
  soil=mix(soil,vec3(.48,.345,.265),peaks);
  vec3 ground=mix(water,soil,land);
  float ice=max(polar,land*smoothstep(.725,.792,h+.081*(field.a-.5)));
  ground=mix(ground,vec3(.83,.95,1.),ice);
  ground*=mix(1.,relief(n,L,h*.017),max(land,ice));
  float shadow=vaporAt(n,L,.009,.028);
  float clouds=cloudCover(n,V);
  ground*=1.-.54*shadow*smoothstep(-.05,.19,dot(n,L));
  vec3 haze=vec3(.89,.94,1.)*(.78+.30*clouds);
  vec3 halfDir=(L+V)/max(.001,length(L+V));
  glint=pow(max(0.,dot(n,halfDir)),112.)*(1.-land)*(1.-ice)*(1.-clouds)*(.55+field.w);
  return mix(ground,haze,clouds);
}

// Irregular curtains along the night-side polar ovals.
vec3 aurora(vec3 local,float light,float mu){
  float phase=.14*weatherTime;
  local.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*local.xz;
  vec4 flow=climateAt(local.zxy);
  float lat=abs(local.y)+.078*(flow.r-.5)+.036*(flow.b-.5);
  float arc=exp(-abs(lat-.814)*92.)+.42*exp(-abs(lat-.854)*135.);
  float fade=1.-smoothstep(-.33,.08,light);
  vec3 veil=mix(vec3(.025,.87,.60),vec3(.43,.22,1.),smoothstep(.806,.854,lat));
  return veil*arc*fade*(.22+.78*flow.g)*(.22+.38*(1.-mu));
}
