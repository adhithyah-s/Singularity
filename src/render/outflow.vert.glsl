uniform float pixels,gain;
attribute vec3 params;
varying vec3 light;
void main(){
  float pole=position.y<.5?-1.:1.;
  float a=tau*fract(2.*position.y);
  // An outward pulse is sampled at launch time, so the moving knots
  // lag the engine by their actual flight time along the axis.
  float progress=fract(position.x+clockTime*(.038+.004*params.x));
  float h=1.+progress*8.52;
  float launch=clockTime-h/.353;
  float pulse=.5+.5*cos(1.03*launch+.77*sin(.67*launch));
  float knot=pow(pulse,5.);
  float spread=.14+.39*exp(-(h-1.)*2.7)+.033*h;
  float layer=params.z;
  float radius=spread*(.16+.61*params.x+.13*position.z);
  float fade=(1.-smoothstep(7.3,9.4,h))*smoothstep(.88,1.21,h);
  vec3 tint=mix(vec3(.28,.91,1.),vec3(.16,.29,1.),progress);
  float power=fade*(.012+.028*knot)*(.66+params.y);
  float size=.16+.24*params.y;
  if(layer<.20){
    // Bright central spine.
    radius*=.34;
    tint=vec3(.58,.89,1.);
    size=.068+.14*params.y;
    power*=1.67;
  }else if(layer<.54){
    // The rotating sheath is wider than the collimated core.
    float twist=.72*launch+.85*h+pole*.5;
    a=floor(a*5./tau)*tau/5.+twist+.33*position.z;
    radius*=1.13+.83*params.y;
    tint=mix(vec3(.12,.48,1.),vec3(.65,.18,.94),progress);
    power*=.69;
  }else if(layer<.81){
    // Broad faint envelope. Draw a few faster glints between the knots.
    radius*=1.3+2.8*params.y;
    size=.6+.65*params.x;
    power*=.094;
    if(params.x>.95){size=.12;power*=70.;}
  }else{
    // Internal working surfaces: successive pulses plough through slower
    // material, forming ragged, hollow paraboloids that flare downstream.
    float shell=floor(3.*params.x);
    float u=fract(3.*params.x);
    float tip=fract((shell+position.x*.046+clockTime*.052)/3.);
    float bow=1.38+8.48*tip+.29*sin(shell*2.7+tip*3.14)*sin(tip*3.14159);
    float curl=a*4.+.62*clockTime+pole;
    float rough=.075*sin(curl)+.043*sin(13.*a+.5*clockTime)+.033*position.z;
    radius=(.17+1.44*u)*(.36+tip)*(1.+rough);
    h=bow-(1.94*u*u+.13*position.z+.18*sin(curl))*tip;
    float life=smoothstep(0.,.23,tip)*(1.-smoothstep(.82,1.,tip));
    float rim=.4+.6*pow(.5+.5*cos(curl),2.);
    power=life*rim*(1.-.84*u)*.072;
    size=.19+.35*params.y;
    tint=mix(vec3(.18,.74,1.),vec3(1.,.18,.43),smoothstep(.07,.77,u));
  }
  // Tiny precession, equal and opposite in the two lobes.
  vec3 center=radial(.27*(clockTime-h/.353))*h*.021;
  vec3 p=pole*(vec3(0.,h,0.)+center+radius*radial(a));
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float diameter=size*pixels/max(.05,-eye.z);
  gl_PointSize=clamp(diameter,1.2,60.);
  light=gain*power*tint*min(1.,diameter/gl_PointSize);
  gl_Position=projectionMatrix*eye;
}
