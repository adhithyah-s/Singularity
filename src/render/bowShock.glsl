uniform float clockTime;
varying vec3 shell;
varying float edge;
varying float side;
void main(){
  float age=.093*clockTime;
  vec2 uv=shell.xz;
  float fog=noise2(uv*1.6+vec2(side,age));
  float detail=noise2(uv*5.5+2.4*fog+age);
  float filaments=noise2(uv*14.+detail*3.+fog+age*.4);
  float hot=.48*fog+.32*detail+.20*filaments;
  float r=edge+.18*(hot-.5);
  float rim=exp(-28.*abs(r-.38))+.35*exp(-43.*abs(r-.66));
  float web=exp(-abs(hot-.52)*40.);
  float gas=(.46*hot+.52*web+.88*rim)*(.22+hot)*(1.-smoothstep(.42,1.,edge));
  vec3 color=mix(vec3(.12,.69,1.),vec3(.48,.15,1.),smoothstep(.0,.32,r));
  color=mix(color,vec3(1.,.16,.34),smoothstep(.25,.59,r));
  gl_FragColor=vec4(color*gas,.5);
}
