// Bake distances to the two nearest rock cells on the unit sphere.
// 3D cells keep the rifts continuous across the date line and at both poles.
vec3 site(vec3 p){
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}
float rifts(vec3 p){
  vec3 cell=floor(p),f=fract(p);
  vec2 best=vec2(10.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 delta=vec3(x,y,z);
    vec3 offset=delta+.13+.74*site(cell+delta)-f;
    float d=dot(offset,offset);
    best=vec2(min(best.x,d),min(best.y,max(best.x,d)));
  }
  return sqrt(best.y)-sqrt(best.x);
}
void main(){
  vec2 a=(coord-.5)*vec2(6.2831853,3.14159265);
  vec3 n=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
  vec2 uv=vec2(n.x+.62*n.y,n.z-.48*n.y);
  vec3 warp=vec3(clouds(uv*2.6+4.),clouds(3.1*n.yz+1.3*n.x),clouds(2.7*n.xy-1.9*n.z));
  vec3 p=n+.34*(warp-.5);
  vec2 f=p.xy+vec2(.41,-.85)*p.z;
  float grain=clouds(f*33.);
  p+=.024*(grain-.5);
  float major=rifts(4.4*p+7.3);
  float fine=rifts(15.8*p.zxy-4.2);
  float basin=.45*warp.x+.34*warp.y+.21*warp.z;
  gl_FragColor=vec4(major,fine,basin,grain);
}