uniform float phase,pixels,power;
varying vec3 light;
void main(){
  float u=position.x;
  float lane=position.z;
  float r=3.1+11.4*u;
  float width=.17;
  if(lane<.46){
    r=4.5+1.9*u+.09*sin(59.*u);
    width=.053;
  }else if(lane<.79){
    r=9.6+1.5*u;
    width=.075;
  }
  float a=6.2831853*position.y+phase/(r*sqrt(r));
  float z=fract(lane*391.);
  float y=width*(z-.5)*r+.23*sin(a+.28*r);
  vec3 p=vec3(r*cos(a),y,-r*sin(a));
  vec4 eye=modelViewMatrix*vec4(p,1.);
  float size=fract(lane*71.);
  float diameter=(.042+.15*size*size)*pixels/max(.05,-eye.z);
  gl_PointSize=clamp(diameter,1.35,48.);
  float sparkle=pow(size,25.);
  vec3 tint=mix(vec3(1.,.45,.14),vec3(.29,.61,1.),smoothstep(6.,13.,r));
  tint=mix(tint,vec3(1.,.95,.78),sparkle*.7);
  float clump=.64+.36*sin(3.*position.y*6.2831853+r);
  light=power*tint*clump*(.25+1.55*sparkle)*min(1.,diameter/gl_PointSize);
  gl_Position=projectionMatrix*eye;
}
