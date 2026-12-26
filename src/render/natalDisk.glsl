varying vec3 spot;
uniform sampler2D pattern;
uniform float face;
// Cross-fade overlapping material intervals. Differential winding then
// stays bounded even after hours, with continuous velocity at each join.
vec4 gas(float r,float a,float age){
  float origin=pow(pow(r,1.5)+1.5*disk.z*age,2./3.);
  float rotation=log(origin/r)/disk.z;
  vec2 st=vec2((a-rotation)/tau,origin/(disk.y+1.));
  vec2 dx=dFdx(st),dy=dFdy(st);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  return textureGrad(pattern,st,dx,dy);
}
void main(){
  float r=length(spot.xz);
  float a=atan(-spot.z,spot.x);
  float age=mod(clockTime,18.);
  vec4 cloud=mix(gas(r,a,age+18.),gas(r,a,age),smoothstep(0.,18.,age));
  float spiral=folds(r+.41*(cloud.r-.5),a);
  float arm=pow(spiral,3.);
  float rough=.56*cloud.r+.25*cloud.a+.19*cloud.g;
  float lane=sin(10.4*r+2.8*rough+.4*cos(2.*a-clockTime*.083));
  float contrast=.28+.71*arm+.29*lane+2.7*(rough-.43)+.38*cloud.b;
  float gap=1.-.82*exp(-abs(r-6.8-.09*lane)*5.);
  gap*=1.-.58*exp(-abs(r-8.35)*8.);
  float hot=exp(-.41*(r-disk.x));
  vec3 edge=mix(vec3(.26,.07,.105),vec3(.96,.28,.067),smoothstep(.13,.53,hot));
  edge=mix(edge,vec3(1.5,.96,.52),smoothstep(.48,.97,hot));
  vec3 warm=edge*(.64+.6*hot);
  vec3 ice=vec3(.19,.46,.89);
  vec3 color=mix(warm,ice,(.18+.66*arm)*smoothstep(5.9,10.3,r));
  float line=.38+.64*cloud.b+.49*cloud.g;
  float depth=max(.04,contrast)*gap*line;
  float density=envelope(r);
  vec3 light=color*depth*(.6+.56*arm);
  light+=vec3(1.,.41,.095)*hot*.31;
  light+=vec3(.37,.28,.6)*.12*arm;
  gl_FragColor=vec4(light,density*(.29+.54*smoothstep(.08,.94,depth))*(.86+.14*face));
}
