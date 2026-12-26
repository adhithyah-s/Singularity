uniform vec3 sun,center,pigment;
uniform mat4 modelMatrix;
uniform float kind,extent,strength;
uniform float weatherMode;
varying vec3 point,eyeRay,shell;
void main(){
  vec3 ray=normalize(eyeRay);
  vec3 tangent=shell-ray*dot(shell,ray);
  float altitude=max(0.,extent*length(tangent)-1.);
  vec3 L=normalize(sun-center);
  // Sample sunlight at the closest approach along the ray.
  vec3 normal=normalize(mat3(modelMatrix)*tangent+vec3(1e-8));
  float light=dot(normal,L);
  float day=smoothstep(-.22,.38,light);
  float dusk=exp(-abs(light+.015)*8.);
  vec3 hue=kind<.5?vec3(1.,.24,.036):kind<1.5?vec3(.115,.48,1.):
    kind<2.5?vec3(.22,.74,1.):mix(pigment,vec3(1.),.14);
  float depth=kind<.5?88.:kind<1.5?55.:kind<2.5?39.:64.;
  if(weatherMode>1.5)hue=vec3(1.,.48,.18);
  if(weatherMode>2.5){
    hue=vec3(1.,.27,.046);
    depth=52.;
    day=.52+.48*day;
  }
  float gas=exp(-altitude*depth)*(1.-smoothstep(.067,.099,altitude));
  vec3 color=hue*(.15+.59*day)+vec3(1.,.49,.17)*dusk*.48;
  color+=vec3(.57,.8,1.)*gas*(.09+.36*day);
  gl_FragColor=vec4(color*gas*strength,1.);
}
