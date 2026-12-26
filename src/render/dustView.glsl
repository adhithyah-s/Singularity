uniform sampler2D locations,motion;
uniform float fraction,time,opacity,sizeScale,scaleEdit;
uniform vec3 pivot;
attribute vec4 initial,orbit;
attribute vec3 tint;
uniform vec3 center[2],original[2],originVelocity[2];
uniform bool pair;
varying vec3 flux;
void main(){
#ifdef ANALYTIC
  int i=pair&&gl_VertexID%4==0?1:0;
  vec3 dir=initial.xyz-original[i];
  float phase=time*orbit.w;
  vec3 local=dir*cos(phase)+(orbit.xyz-originVelocity[i])*sin(phase)/orbit.w;
  // A gentle tidal stretch on the near side in the low-cost path.
  vec3 offset=center[1-i]-center[i];
  float d=max(1.,length(offset));
  float facing=max(0.,dot(local,offset/d));
  if(pair)local+=offset/d*min(.42*d,facing*facing*18./(d*d))*smoothstep(0.,3.,time);
  vec3 p=center[i]+local;
  float light=initial.w;
#else
  int width=textureSize(locations,0).x;
  ivec2 pixel=ivec2(gl_VertexID%width,gl_VertexID/width);
  vec4 state=texelFetch(locations,pixel,0);
  vec3 p=state.xyz+texelFetch(motion,pixel,0).xyz*fraction;
  float light=state.w;
#endif
  p=pivot+(p-pivot)*scaleEdit;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  float closeUp=clamp(65./max(1.,-eye.z),.45,2.);
  gl_PointSize=clamp((1.6+light*9.)*sizeScale*closeUp,1.4,6.);
  flux=tint*light*opacity*smoothstep(.6,6.,-eye.z);
}
