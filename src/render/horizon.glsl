varying vec2 coord;
uniform sampler2D sky,depths,pattern;
uniform vec3 center,axis,east;
uniform vec2 rayScale,clipRange;
uniform float seconds,radius,heat,pixel;
uniform float detailLevel;

float viewDepth(vec2 uv){
  float z=texture2D(depths,uv).r;
  return clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
}

// Color samples are bilinear. One nearest depth sample misses foreground
// fragments at a planet's edge, leaving a dotted rim in the warped sky.
bool clearFootprint(vec2 uv){
  vec2 d=.5/vec2(textureSize(depths,0));
  vec2 e=vec2(d.x,-d.y);
  float z=min(min(viewDepth(uv-d),viewDepth(uv+d)),min(viewDepth(uv-e),viewDepth(uv+e)));
  return z>-center.z;
}

// Radiance in the disk plane. The inner lanes shear past the outer ones.
vec3 plasma(float r,float a,float side){
  float x=clamp((r-1.28)/4.35,0.,1.);
  float speed=.44*pow(max(1.,r),-1.5);
  // Cross-fade two shear intervals so the banding retains its detail even
  // after the simulation has been running for many orbits.
  float cycle=seconds/12.;
  float t0=fract(cycle)-.5,t1=fract(cycle+.5)-.5;
  float phase=a*.15915494+.23*log(r);
  // Avoid a mip seam at the angle wrap.
  vec2 dx=vec2(.05*dFdx(a),dFdx(x)),dy=vec2(.05*dFdy(a),dFdy(x));
  dx.x=clamp(dx.x,-.02,.02);
  dy.x=clamp(dy.x,-.02,.02);
  vec4 flow=mix(textureGrad(pattern,vec2(phase-12.*t0*speed,x),dx,dy),
                textureGrad(pattern,vec2(phase-12.*t1*speed+.37,x),dx,dy),
                smoothstep(0.,.5,abs(t0)));
  vec4 detail=flow;
  if(detailLevel>.5)detail=textureGrad(pattern,vec2(phase*2.+x*.65-seconds*.062,x),dx*1.5,dy*1.5);
  if(detailLevel>1.5){
    vec4 wisps=textureGrad(pattern,vec2(phase*4.+flow.g*.04-seconds*.15,x),dx*3.,dy*3.);
    detail.g+=.62*(wisps.b-.5);
  }
  float turbulence=dot(flow,vec4(.32,.24,.20,.24))+.24*(detail.g-.5);
  float rim=smoothstep(1.28,1.57,r)*(1.-smoothstep(3.3,5.65,r+.56*(flow.r-.5)));
  float thread=.5+.5*sin(81.*r+13.*flow.r+4.*detail.b);
  float filament=mix(thread,.5,smoothstep(.012,.1,fwidth(r)));
  float gas=(.19+3.7*pow(max(.0,turbulence),2.5))*(.52+.88*filament);
  float beam=clamp(1.+.58*side,.38,1.62);
  float temp=clamp(1.-x*1.38+.19*side+.42*heat+.32*(flow.g-.5),0.,1.35);
  vec3 color=mix(vec3(.77,.14,.038),vec3(1.,.53,.18),smoothstep(.05,.85,temp));
  color=mix(color,vec3(1.,.92,.73),smoothstep(.72,1.18,temp));
  color=mix(color,vec3(.57,.8,1.),smoothstep(1.1,1.35,temp));
  return color*rim*gas*beam*(1.6+heat*1.8)*exp(-1.9*x);
}

vec3 diskSample(vec3 hit,vec3 right){
  float r=length(hit);
  if(r<1.27||r>5.95) return vec3(0.);
  float phi=atan(dot(hit,cross(axis,east)),dot(hit,east));
  return plasma(r,phi,dot(hit,right)/r);
}

void main(){
  vec3 base=texture2D(sky,coord).rgb;
  vec3 ray=normalize(vec3((coord*2.-1.)*rayScale,-1.));
  float along=dot(ray,center);
  vec3 impact=(ray*along-center)/radius;
  float b=length(impact);
  if(along<=0.||b>8.||viewDepth(coord)<-ray.z*along){
    gl_FragColor=vec4(base,1.);
    return;
  }
  // Bend the background lookup toward the axis, dropping the deflection
  // continuously at the edge. Never copy a foreground object into its wake.
  float bend=(1.-smoothstep(4.,8.,b))*4.85/(b*b+.16);
  vec3 warped=ray-impact*bend*radius/along;
  vec2 sampleUV=.5+.5*warped.xy/(max(.001,-warped.z)*rayScale);
  vec2 border=min(sampleUV,1.-sampleUV);
  if(min(border.x,border.y)>0.){
    vec3 behind=base;
    if(clearFootprint(sampleUV)){
      behind=texture2D(sky,sampleUV).rgb;
      if(detailLevel>2.5){
        vec2 delta=.42/vec2(textureSize(sky,0));
        behind=.5*behind+.25*(texture2D(sky,sampleUV-delta).rgb+texture2D(sky,sampleUV+delta).rgb);
      }
    }
#ifdef LENS_SKY
    // The planet occluded this texel. Recover the distant sky instead of
    // outlining the foreground silhouette a second time in the lensed image.
    else behind=skyColor(sampleUV*2.-1.);
#endif
    base=mix(base,behind,smoothstep(0.,.035,min(border.x,border.y)));
  }
  vec3 observer=normalize(-center);
  vec3 right=cross(axis,observer);
  if(dot(right,right)<.00001) right=cross(axis,vec3(1.,0.,0.));
  right=normalize(right);
  vec3 up=cross(observer,right);
  vec2 p=vec2(dot(impact,right),dot(impact,up));
  float side=p.x/max(.01,b);
  float aa=clamp(pixel,.0008,.16);
  float shadow=smoothstep(1.-aa,1.+aa,b);
  // Intersect the observer-side ray with the disk, then turn the ray
  // inward at closest approach. The far face folds into two curved images.
  float elevation=dot(impact,axis);
  float slope=dot(ray,axis);
  vec3 light=vec3(0.);
  if(abs(slope)>.00001){
    float front=-elevation/slope;
    if(front<0.&&along+front*radius>0.) light+=diskSample(impact+front*ray,right);
  }
  vec3 bent=ray-impact*(1.04/max(1.,b*b));
  float bentSlope=dot(bent,axis);
  if(abs(bentSlope)>.00001){
    float rear=-elevation/bentSlope;
    if(rear>=0.){
      vec3 folded=diskSample(impact+rear*bent,right);
      float secondary=smoothstep(0.,.2,elevation*slope);
      light+=folded*(1.-.54*secondary);
    }
  }
  // Thin hot rim and the much wider scattered light around the disk.
  float gap=abs(b-1.025);
  float line=exp(-gap/max(.012,aa*.64));
  float halo=exp(-gap*7.5)*.45+exp(-gap*1.26)*.14;
  float tilt=abs(dot(observer,axis));
  float plane=abs(p.y)/(tilt+.13);
  float glow=exp(-plane*1.15)*exp(-abs(p.x)*.46);
  float arc=exp(-abs(b-1.18)*18.)*(.52+.48*side);
  light+=vec3(1.,.56,.23)*arc*(.4+.5*heat);
  light+=vec3(1.,.48,.17)*(halo+glow*.63)*(1.+heat+.22*side);
  light+=vec3(1.,.88,.63)*line*(1.62+.55*side+heat);
  vec3 sum=base*exp(-light.r*.86)+1.-exp(-light);
  gl_FragColor=vec4(mix(base,sum,1.-smoothstep(6.,8.,b))*shadow,1.);
}
