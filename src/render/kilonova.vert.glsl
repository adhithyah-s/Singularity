attribute vec3 noiseSeed;
uniform float age,pixels,energy;
varying vec3 light;
const float tau=6.2831853;
void main(){
  if(energy<=0.){
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    light=vec3(0.);
    return;
  }
  float f=position.x,a=tau*position.y,g=position.z;
  float side=noiseSeed.x<.5?-1.:1.;
  float layer=noiseSeed.y;
  float hot=exp(-age*1.19);
  float front=.44+age*4.8/(1.+.29*age);
  float size,power;
  vec3 p,hue;
  if(layer<.54){
    // Tidal arms unwind into the slower, heavy equatorial ejecta.
    float u=f+.028*g;
    float theta=4.1*u+age*(.79+.23*u)+.12*g;
    float wave=sin(5.*theta+side)+.29*sin(13.*theta);
    float radius=front*(.18+.76*u+.021*wave+.084*(noiseSeed.x-.5)+.064*g);
    p=side*vec3(cos(theta)*radius,front*(.044*noiseSeed.z*g+.016*sin(theta*3.)),-sin(theta)*radius);
    float spark=step(.94,noiseSeed.z);
    hue=mix(vec3(1.,.047,.012),vec3(1.,.63,.16),.18+.38*f+.19*wave);
    hue=mix(hue,vec3(.75,.83,1.),hot*hot);
    size=mix(.105+.22*noiseSeed.z,.046,spark);
    power=(.072+spark*.81)*(.46+f)*smoothstep(0.,.67,age);
  }else if(layer<.89){
    // A faster, cooler-looking polar wind expands out of the orbital plane.
    float latitude=asin(f);
    float radial=front*(.98+.088*sin(5.*a+6.*latitude)+.055*g);
    float w=radial*cos(latitude)*(.51+.19*sin(3.*latitude));
    p=vec3(w*cos(a),side*radial*sin(latitude)*1.04,w*sin(a));
    hue=mix(vec3(.67,.16,1.),vec3(.11,.75,1.),f);
    hue=mix(hue,vec3(.97,.21,.055),smoothstep(1.35,3.9,age));
    size=.14+.42*noiseSeed.z;
    power=.062*(.36+.64*f)*smoothstep(.04,.67,age);
  }else{
    float radius=front*(.32+1.19*f);
    float y=.55*g;
    p=radius*normalize(vec3(cos(a),y,sin(a)));
    size=.025+.092*noiseSeed.z;
    hue=mix(vec3(1.,.54,.18),vec3(.65,.89,1.),hot);
    power=1.13*noiseSeed.z*smoothstep(0.,.48,age);
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float diameter=.78*size*pixels/max(.05,-eye.z);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(diameter,1.3,41.);
  light=hue*energy*power*min(1.,diameter/gl_PointSize);
}
