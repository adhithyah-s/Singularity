attribute vec3 begin,finish;
attribute vec4 life;
attribute float branch;
uniform float time,pixels,intensity;
varying vec2 trail;
varying float power,energy;
// Distance grows fastest at the top. Denser air slows the luminous head
// and trailing material follows the very same path at earlier times.
void main(){
  float age=mod(time+life.x,life.y)/life.z;
  if(age>1.52||(branch!=0.&&(life.w<.46||age<.5))){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  power=life.w;
  float lag=mix(.52,-.075,uv.x);
  float phase=clamp(age-lag,0.,1.);
  float progress=phase*(1.27-.27*phase);
  vec3 path=mix(begin,finish,progress);
  // Hot fragments separate late, losing more speed than the parent.
  // The lateral displacement lies tangent to the atmosphere.
  float split=smoothstep(.48,1.,phase);
  if(branch!=0.){
    vec3 lateral=normalize(cross(finish,begin));
    path+=split*(lateral*branch*.031+(begin-finish)*(.12+.035*branch));
  }
  vec4 point=modelViewMatrix*vec4(path,1.);
  vec3 velocity=mat3(modelViewMatrix)*(finish-begin);
  vec3 right=cross(velocity,-point.xyz);
  right/=max(.000001,length(right));
  float screen=max(.001,pixels/max(.05,-point.z));
  float extent=(.016+.041*power)*length(modelMatrix[0].xyz);
  if(branch!=0.)extent*=.37;
  float halfWidth=max(2.8/screen,extent);
  point.xyz+=right*(uv.y*2.-1.)*halfWidth;
  float longitudinal=length(velocity)*lag/halfWidth;
  trail=vec2(uv.y*2.-1.,longitudinal);
  float flare=exp(-abs(phase-.79)*17.);
  float heat=smoothstep(0.,.36,phase)*(1.-smoothstep(.79,1.,phase));
  float wake=exp(-max(0.,lag)*(5.9-3.*power))*(1.-smoothstep(.32,.52,lag));
  energy=heat*wake*intensity*(.7+power*1.4+flare*power*2.6)*min(1.,extent/halfWidth);
  if(branch!=0.)energy*=split*.8;
  gl_Position=projectionMatrix*point;
}
