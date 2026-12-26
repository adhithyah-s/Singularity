uniform float pixels,gain;
attribute vec3 params;
varying vec3 light;
void main(){
  float phase=fract(position.x+clockTime/crossing);
  float r=pow(pow(disk.y,1.5)-phase*crossing*1.5*disk.z,2./3.);
  float a=position.y*tau+log(disk.y/r)/disk.z;
  float hot=exp(-.4*(r-disk.x));
  float vertical=position.z*thickness(r);
  vec3 p=radial(a)*r;
  p.y=planeHeight(r,a)+vertical;
  float energy=envelope(r)*(.15+pow(folds(r,a),2.))*(.55+params.x);
  float size=.028+.082*params.y*params.y;
  vec3 tint=mix(vec3(1.,.38,.13),vec3(1.,.91,.61),hot);
  tint=mix(tint,vec3(.42,.67,1.),smoothstep(6.8,10.5,r)*params.x);
  if(params.z<.17){
    // Two antipodal pairs of funnel streams. Dipole field lines follow
    // r = r0 sin²(theta) from the inner disk down to the photosphere.
    float age=fract(position.x+clockTime*(.081+.017*params.x));
    float side=position.y<.5?-1.:1.;
    float tube=fract(position.y*2.);
    float radius=1.96+.21*position.z;
    float latitude=side*(.045+.91*age);
    float phi=.23*clockTime+(tube<.5?0.:3.14159265)+.36*side+.26*age+.46*(fract(2.*tube)-.5);
    float lengthAlong=radius*pow(cos(latitude),2.);
    p=lengthAlong*(radial(phi)*cos(latitude)+vec3(0.,sin(latitude),0.));
    tint=mix(vec3(1.,.35,.11),vec3(1.,.93,.68),age);
    energy=.15*smoothstep(0.,.15,age)*(.41+params.x);
    size=.09+.12*params.y;
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float diameter=size*pixels/max(.05,-eye.z);
  gl_PointSize=clamp(diameter,1.35,44.);
  float core=params.y>.962?1.4:.32;
  light=gain*tint*energy*core*min(1.,diameter/gl_PointSize);
  gl_Position=projectionMatrix*eye;
}
