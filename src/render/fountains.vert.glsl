// Elliptic motion. Rotate the launch frame back to the planet's orientation
// at lift-off so the ground moves underneath each ballistic arc.
attribute vec3 transverse;
attribute vec4 orbit;
attribute vec4 trait;
uniform mat3 surfaceFrame;
uniform float clockTime,spinRate,pixels,power;
varying vec3 fire;
varying float haze;

void main(){
  float e=orbit.x,a=orbit.y,halfArc=orbit.z;
  float duration=2.*halfArc*a*sqrt(a);
  float u=fract(clockTime/duration+trait.x);
  float m=(2.*u-1.)*halfArc;
  float q=m/(1.+e);
  for(int i=0;i<3;i++)q-=(q+e*sin(q)-m)/(1.+e*cos(q));
  float x=a*(e+cos(q)),y=a*sqrt(1.-e*e)*sin(q);
  float c=orbit.w,s=sqrt(max(0.,1.-c*c));
  vec3 p=position*(c*x-s*y)+transverse*(s*x+c*y);
  float age=duration*u;
  float w=spinRate*age;
  p.xz=mat2(cos(w),sin(w),-sin(w),cos(w))*p.xz;
  vec4 eye=modelViewMatrix*vec4(transpose(surfaceFrame)*p,1.);
  float launch=clockTime-age;
  float beat=.5+.5*cos(2.9*launch+trait.w+.67*sin(launch*1.71+trait.w));
  float pulse=.24+1.31*beat*beat;
  float temp=pow(1.-u,.72);
  float size=trait.y;
  haze=step(.058,size);
  float diameter=pixels*size*(.77+.38*temp)/max(.05,-eye.z);
  gl_PointSize=clamp(diameter,1.25,70.);
  vec3 hot=mix(vec3(1.,.108,.008),vec3(1.55,.66,.12),temp*temp);
  hot+=vec3(.13,.34,.38)*smoothstep(.77,1.,temp);
  float fade=smoothstep(.0,.05,u)*(1.-smoothstep(.84,1.,u));
  fire=hot*trait.z*pulse*fade*power*(.34+.86*temp)*min(1.,diameter/gl_PointSize);
  gl_Position=projectionMatrix*eye;
}