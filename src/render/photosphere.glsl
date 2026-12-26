uniform vec3 observer;
uniform float seconds;
uniform vec2 weatherOffset;
#ifdef BAKE_MAP
void main(){
  vec2 uv=coord*2.-1.+weatherOffset;
  float heat=clouds(uv*5.7+31.);
  float swirl=clouds(uv*14.+heat*2.3);
  float flow=clouds(uv*38.+vec2(heat,swirl)*5.1);
  float cells=noise2(uv*205.+vec2(flow,swirl)*8.);
  gl_FragColor=vec4(heat,swirl,flow,cells);
}
#else
uniform sampler2D solar;
#ifdef SYSTEM_STAR
uniform vec3 tint;
uniform float phase,flare;
#endif
void main() {
  vec3 n=normalize(p-sun);
  float facing=clamp(dot(n,normalize(observer-p)),0.,1.);
#ifdef SYSTEM_STAR
  float a=phase+seconds*.026*(1.-.23*n.y*n.y);
  n.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*n.xz;
  n.xy=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*n.xy;
#endif
  // Projected convection cells break into narrower filaments near the limb.
  vec2 uv=n.xy+weatherOffset;
  vec2 st=n.xy*.5+.5;
  vec4 layers=texture2D(solar,st);
  float heat=layers.x,swirl=layers.y;
  // Keep large features fixed while small convection cells turn over.
  vec2 curl=vec2(sin(heat*36.+seconds*.58),cos(swirl*24.-seconds*.49));
  vec2 fine=texture2D(solar,st+.0022*curl).zw;
  // Convection turns over at different speeds in neighboring cells.
  vec2 upwell=texture2D(solar,st.yx-.003*curl.yx).zw;
  fine=mix(fine,upwell,.28+.24*sin(seconds*.84+heat*18.+swirl*9.));
  float flow=fine.x, cells=fine.y;
  float sparks=noise2(uv*516.+cells*.23);
  float flux=.32*heat+.27*swirl+.2*flow+.14*cells+.07*sparks;
  float bright=smoothstep(.31,.74,flux);
  float spot=smoothstep(.19,.33,heat*.72+swirl*.28);
  vec3 gold=mix(vec3(1.,.36,.035),vec3(1.,.92,.58),bright);
  gold=mix(gold,vec3(1.,.978,.84),.77*pow(facing,1.8));
  gold*=.68+.32*spot;
  gold+=vec3(.025,.095,.115)*(sparks-.5);
  float pulse=noise2(uv*104.+vec2(seconds*1.6,seconds*.65));
  float flecks=smoothstep(.74,.96,cells)*smoothstep(.39,.83,sparks)*pulse;
  gold+=vec3(.08,.29,.46)*flecks;
  gold+=vec3(.21,.38,.31)*exp(-9.*facing);
#ifdef SYSTEM_STAR
  float granule=clamp(.65*bright+.21*cells+.14*flow,0.,1.);
  vec3 plasma=mix(tint*tint*.64,mix(tint,vec3(1.),.48),granule);
  plasma*=mix(.58,1.21,sqrt(facing))*(.57+.43*spot);
  plasma+=vec3(.26,.18,.12)*facing*facing*(.57+.62*granule);
  plasma+=tint*(.32*flecks+.22*exp(-12.*facing));
  gold=mix(gold,plasma,smoothstep(0.,.1,abs(phase)));
  gold+=flare*(.25+.67*granule)*vec3(.87,.93,1.);
#endif
  float lane=smoothstep(.48,.84,abs(flow-cells)+.24*swirl);
  gold*=1.+.21*(cells-.5)-.22*lane;
  gold+=vec3(.14,.087,.035)*flecks;
  gl_FragColor=vec4(gold,1.);
}
#endif
