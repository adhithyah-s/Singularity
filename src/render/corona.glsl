uniform vec3 source;
uniform float radius;
uniform float size;
void main(){
  float separation=length(source.xy);
  vec2 axis=source.xy/max(.001,separation);
  float contact=separation+size-radius;
  // Concentrate the diffraction flash on the first exposed edge, never on
  // the center of a giant disk. Once clear, only a soft rim spill remains.
  vec2 d=p.xy-axis*radius;
  float r=length(d);
  float a=atan(d.y,d.x);
  float spark=smoothstep(-.02,.05,contact)*(1.-smoothstep(.07,.64,contact));
  float height=length(p.xy)-radius;
  if(abs(height)>.75 && spark<.001){gl_FragColor=vec4(0.);return;}
  float streak=exp(-abs(d.y)*190.-abs(d.x)*2.2);
  float spokes=pow(abs(cos(4.*a+.47)),34.)*exp(-9.*r);
  float glow=smoothstep(-.3,.03,contact)*(1.-smoothstep(.46,1.5,contact));
  float side=exp(-abs(height)*12.-2.3*r);
  vec3 c=vec3(1.,.5,.14)*glow*side;
  c+=vec3(1.,.86,.62)*spark*(.52*streak+2.2*exp(-18.*r)+.64*spokes);
  float overlap=smoothstep(-.06,.13,size-length(p.xy-source.xy));
  c+=vec3(1.,.55,.17)*overlap*exp(-abs(height)*9.)*.38;
  gl_FragColor=vec4(c,1.);
}
