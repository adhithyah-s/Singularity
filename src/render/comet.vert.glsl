attribute vec3 params;
uniform vec3 away,lag;
uniform float time,pixels,activity,power;
varying vec3 light;

void main(){
  bool ion=params.z<.42;
  bool coma=params.z>.86;
  float rate=(ion?.33:.132)*(.83+.34*params.y);
  float age=fract(params.x+time*rate);
  float u=age*(.7+.3*age);
  vec3 center;
  float width;
  float fade=pow(1.-u,1.58)*smoothstep(.0,.036,u);
  float size=.058+.14*params.y;
  if(coma){
    center=vec3(0.);
    width=.11+.24*params.y*params.y;
    light=mix(vec3(.14,1.,.85),vec3(.11,.35,.93),params.y)*.031;
    fade=sin(age*3.14159265);
    size=.24;
  }else if(ion){
    center=away*(5.+7.*activity)*u;
    float ray=floor(params.y*7.)-3.;
    center+=lag*(.007*ray+.009*sin(17.*u+ray-time*1.3))*u;
    width=.043+.113*u;
    light=mix(vec3(.24,1.,1.),vec3(.105,.34,1.),smoothstep(.0,.43,u))*.18;
  }else{
    center=away*(3.1+3.7*activity)*u+lag*u*(.26+1.08*u);
    width=.066+.64*u;
    light=mix(vec3(1.,.91,.64),vec3(1.,.49,.21),u)*.158;
    size*=1.42;
    if(params.y>.972){size*=.24;light*=9.;}
  }
  vec3 v=(modelViewMatrix*vec4(center+position*width,1.)).xyz;
  gl_Position=projectionMatrix*vec4(v,1.);
  float diameter=size*pixels/max(.05,-v.z);
  gl_PointSize=clamp(diameter,2.,76.);
  float coverage=min(1.,diameter/gl_PointSize);
  float exposure=coma?1.:.16+.68*smoothstep(.0,.68,u);
  light*=exposure*fade*activity*power*coverage*coverage*smoothstep(.1,1.,-v.z);
}
