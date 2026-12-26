// Frame X points from the barycentre towards Sirius. Y follows orbital
// angular momentum. These coordinates rotate with the actual binary.
attribute vec3 noiseSeed;
uniform vec2 centers,radii;
uniform float time,motion,pixels,energy,winding;
varying vec3 light;
const float tau=6.2831853;
void main(){
  float f=position.x,a=position.y*tau,g=position.z;
  float side=noiseSeed.x<.5?-1.:1.;
  float cx=side>0.?centers.x:centers.y;
  float r=side>0.?radii.x:radii.y;
  float layer=noiseSeed.y;
  vec3 hue=side>0.?vec3(.055,.67,1.):vec3(.66,.24,1.);
  vec3 core=side>0.?vec3(.49,.94,1.):vec3(1.,.58,.95);
  float t=time*motion;
  float pole=noiseSeed.z<.5?-1.:1.;
  float size,power;
  vec3 p;
  if(layer<.40){
    // Trailing plasma sheets leave the rotating source in opposite arms.
    float span=7.8*f,phi=winding*span+.04*g;
    float turbulence=.17*sin(2.2*span-.72*t)+.09*sin(4.*span+t);
    float braid=position.y<.5?1.:-1.;
    float dist=cx+side*(span*.63+(.09+.56*f)*g+(.17+.092*sin(span*2.+t))*braid);
    p=vec3(cos(phi)*dist,turbulence*side+(.062+.62*f)*noiseSeed.z*g,sin(phi)*dist);
    float knot=.5+.5*sin(span*5.-t*2.8+side);
    float fine=step(.95,noiseSeed.z);
    size=mix(.16+.41*f,.05,fine);
    power=(.047+.082*knot+.61*fine)*pow(1.-f,1.7)*smoothstep(0.,.07,f);
    hue=mix(hue,core,knot*.38+fine*.54);
  }else if(layer<.68){
    // A rotating oblique dipole, sampled from footpoint to footpoint.
    float phase=t*.72+side;
    float line=floor(position.y*9.);
    float longitude=line*tau/9.+phase+.026*g;
    float radius=r*(3.32+.89*sin(line*12.63+side+line)+.14*g);
    float lat=1.13*(2.*f-1.);
    float lengthAlong=radius*cos(lat)*cos(lat);
    p=lengthAlong*vec3(cos(longitude)*cos(lat),sin(lat),sin(longitude)*cos(lat));
    float tilt=side*.36+.18*sin(phase);
    p.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.xy;
    p.x+=cx;
    size=.069+.09*noiseSeed.z;
    power=.092+.19*pow(.5+.5*cos(15.*lat-t*3.9+longitude),4.);
  }else if(layer<.84){
    // A family of flux arches joining the two magnetospheres.
    float arch=sin(f*3.14159265);
    float drift=t*.49+floor(position.y*5.)*tau/5.+.035*g;
    float span=centers.x-centers.y;
    float h=arch*span*(.155+.018*g+.043*sin(t+f*6.+drift));
    p=vec3(mix(centers.y,centers.x,f),cos(drift)*h,sin(drift)*h);
    hue=mix(vec3(.74,.23,1.),vec3(.08,.61,1.),f);
    size=.055+.082*noiseSeed.z;
    power=(.17+.19*pow(.5+.5*sin(t*3.7+f*13.+drift),3.))*sqrt(max(0.,arch));
  }else{
    // Outgoing particles carry the orientation at their time of launch.
    float z=3.45*f+r*.8;
    float phase=.94*t-.37*z+side;
    float slope=side*.31+.13*sin(phase);
    float w=(.056+.16*f)*g;
    p=vec3(cx+pole*z*slope+w*cos(a),pole*z,pole*z*.16*cos(phase)+w*sin(a));
    size=.073+.23*position.y;
    power=(.045+.112*pow(.5+.5*cos(z*7.-t*5.),2.))*pow(1.-f,1.55);
    hue=mix(core,hue,f);
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float diameter=.78*size*pixels/max(.05,-eye.z);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(diameter,1.35,39.);
  light=hue*energy*power*min(1.,diameter/gl_PointSize);
}
