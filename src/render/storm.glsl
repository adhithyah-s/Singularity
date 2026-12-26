uniform float weatherMode;
uniform vec4 strike;
vec3 swirl(vec3 q,vec3 axis,float size,float spin);

// Project the cyclone onto its own tangent plane. A bounded twist bends
// the underlying jets and a rotating second field supplies the eyewall.
vec3 cyclone(vec3 local,vec3 n,vec3 L,out vec3 emission){
  vec3 axis=normalize(vec3(-.38,.23,1.));
  vec3 east=normalize(cross(vec3(0.,1.,0.),axis));
  vec3 north=cross(axis,east);
  vec2 plane=vec2(dot(local,east),dot(local,north)*1.35);
  float radius=length(plane);
  float nearSide=smoothstep(.32,.86,dot(local,axis));
  float weight=nearSide*(1.-smoothstep(.27,.69,radius));
  float t=weatherTime;
  float turn=.57*t;
  vec2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*plane;
  vec4 cells=climateAt(normalize(axis+east*spin.x+north*spin.y));
  float ridge=radius+(.016+.037*radius)*(cells.r-.5)+.006*(cells.b-.5);
  float twist=nearSide*7.15*exp(-ridge*ridge*8.4);
  vec2 bent=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*plane;
  vec3 q=normalize(local+east*(bent.x-plane.x)+north*(bent.y-plane.y)/1.35);
  // Counter-rotating systems on the opposite hemisphere.
  q=swirl(q,normalize(vec3(-.94,-.36,-.38)),.39,-5.9);
  q=swirl(q,normalize(vec3(.39,.17,-1.)),.45,6.3);
  q=swirl(q,normalize(vec3(.94,-.41,.32)),.29,-5.2);
  float wind=.072*t+.068*sin(q.y*19.+.23*t);
  q.xz=mat2(cos(wind),sin(wind),-sin(wind),cos(wind))*q.xz;
  vec4 flow=climateAt(q);
  float lat=q.y+.093*(flow.r-.5)+.023*(flow.b-.5);
  float bands=.43+.18*sin(lat*23.)+.12*sin(63.*lat+flow.r)+.31*(flow.g-.5);
  bands+=.06*sin(152.*lat)*(1.-smoothstep(.005,.026,fwidth(lat)));
  float flecks=(cells.g-.5)*.19+(cells.b-.5)*.15;
  float height=bands+.18*(flow.b-.5)+weight*flecks;
  float eye=weight*(1.-smoothstep(.047,.079,ridge));
  float wall=weight*exp(-abs(ridge-.106)*28.);
  height+=.28*wall-.44*eye;
  vec3 deck=mix(vec3(.046,.077,.132),vec3(.19,.064,.049),smoothstep(.06,.29,height));
  deck=mix(deck,vec3(.89,.49,.25),smoothstep(.22,.59,height));
  deck=mix(deck,vec3(1.,.92,.75),smoothstep(.5,.79,height));
  deck=mix(deck,vec3(.098,.036,.041),eye);
  deck*=relief(n,L,.01*height);
  emission=vec3(0.);
  if(strike.w>0.){
    vec3 delta=local-strike.xyz;
    vec3 right=normalize(cross(vec3(0.,1.,0.),strike.xyz));
    vec2 offset=vec2(dot(delta,right),dot(delta,cross(strike.xyz,right)));
    float d2=dot(delta,delta);
    // A broken channel branches inside the larger diffuse glow.
    float x=offset.x;
    float seed=13.*strike.y;
    float wav=.015*sin(47.*x+seed)+.008*sin(136.*x)+.003*sin(389.*x+seed);
    float mainChannel=abs(offset.y-wav);
    float fork=abs(offset.y+.74*x-.015+.009*sin(104.*x)+.003*cos(305.*x));
    float spur=abs(offset.y-.49*x-.031+.006*cos(167.*x+seed));
    float branch=min(fork+max(-x,0.),spur+max(x+.01,0.));
    float filament=exp(-min(mainChannel,branch+.002)*238.-d2*89.);
    float halo=exp(-d2*56.)*(.26+.64*flow.g+.47*flow.b);
    emission=strike.w*(vec3(.36,.59,1.)*halo+vec3(.94,.96,1.)*filament);
  }
  return deck;
}
