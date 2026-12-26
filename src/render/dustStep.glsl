uniform sampler2D locations,motion;
uniform vec4 wells[6];
uniform vec3 speeds[6];
uniform float radii[6],lag,dt,scaleEdit;
uniform vec3 pivot,drift;
uniform int count;
layout(location=0) out vec4 nextPosition;
layout(location=1) out vec4 nextVelocity;
void main(){
  ivec2 pixel=ivec2(gl_FragCoord.xy);
  vec4 p=texelFetch(locations,pixel,0);
  vec4 v=texelFetch(motion,pixel,0);
  if(scaleEdit!=1.){
    p.xyz=pivot+(p.xyz-pivot)*scaleEdit;
    v.xyz=drift+(v.xyz-drift)*inversesqrt(scaleEdit);
  }
  // Drift-kick-drift. Evaluate moving wells at each substep's midpoint.
  if(dt>0.&&p.w>0.){
    p.xyz+=v.xyz*(dt*.5);
    vec3 a=vec3(0.);
    for(int i=0;i<6;i++){
      if(i>=count)break;
      vec3 delta=wells[i].xyz-speeds[i]*lag-p.xyz;
      float r2=dot(delta,delta);
      if(r2<radii[i]*radii[i])p.w=0.;
      float inv=inversesqrt(r2+.012);
      a+=delta*(wells[i].w*inv*inv*inv);
    }
    v.xyz+=a*dt;
    p.xyz+=v.xyz*(dt*.5);
  }
  nextPosition=p;
  nextVelocity=v;
}
