float hash(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float clouds(vec2 p) {
  float sum=0., amp=.51;
  for(int i=0;i<8;i++){
    sum+=amp*noise2(p);
    p=mat2(1.65,1.21,-1.21,1.65)*p+vec2(10.7,4.6);
    amp*=.51;
  }
  return sum;
}
