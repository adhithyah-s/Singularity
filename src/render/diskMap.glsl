// Periodic azimuth, with narrow hot filaments nested inside larger eddies.
// Bake once so the moving disk can use mip filtering even in the overview.
float lane(vec2 p,float n){
  float x=p.x*n;
  float f=smoothstep(.0,1.,fract(x));
  float a=mod(floor(x),n);
  return mix(noise2(vec2(a,p.y)),noise2(vec2(mod(a+1.,n),p.y)),f);
}
void main(){
  float r=coord.y;
  vec2 q=vec2(coord.x,r*14.);
  float fold=lane(q,9.);
  q.y+=.91*fold;
  float cells=lane(q*vec2(1.,2.8),25.);
  q.y+=.39*cells;
  float grain=lane(q*vec2(1.,9.),60.);
  float mist=lane(q*vec2(1.,23.),143.);
  float bands=.5+.5*cos(124.*q.y+6.*grain);
  gl_FragColor=vec4(.51*fold+.29*cells+.2*grain,grain,.65*mist+.35*bands,cells);
}
