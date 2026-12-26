varying vec2 trail;
varying float power,energy;
void main(){
  float d=length(vec2(trail.x,min(0.,trail.y)));
  float r=length(trail);
  float filament=exp(-d*d*92.);
  float glow=exp(-d*d*5.);
  float head=exp(-r*r*13.);
  vec3 metal=mix(vec3(.07,.7,1.),vec3(1.,.39,.07),smoothstep(.11,.49,power));
  vec3 hot=mix(metal,vec3(1.,.94,.78),.45+.55*head);
  vec3 color=hot*filament+metal*glow*.38+vec3(.86,.95,1.)*head*1.3;
  gl_FragColor=vec4(color*energy,1.);
}
