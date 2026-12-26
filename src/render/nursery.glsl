uniform float clockTime;
uniform vec3 disk; // inner edge, outer edge, fractional radial speed
uniform float crossing;
const float tau=6.283185307;
// Positive rotation about the local Y axis.
vec3 radial(float a){return vec3(cos(a),0.,-sin(a));}
float envelope(float r){
  return smoothstep(disk.x,disk.x+.63,r)*(1.-smoothstep(disk.y*.61,disk.y,r));
}
float folds(float r,float a){
  return .5+.5*cos(2.*a-5.7*log(r)-clockTime*.111+.35*sin(3.*a+2.*r-clockTime*.06));
}
float planeHeight(float r,float a){
  return .013*r*sin(a+log(r)*3.-clockTime*.053)+.006*r*cos(3.*a-clockTime*.098);
}
float thickness(float r){ return .038*r+.002*r*r; }
