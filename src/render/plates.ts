import * as T from 'three'
import noise from './noise.glsl?raw'

// A single parameterized solid for every patch. XY interpolates four
// shared corner directions. Z runs from the exposed interior to the crust.
export function plateGeometry(){
  const vertices:number[]=[]
  const corner=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(let i=0;i<4;i++){
    const a=corner[i],b=corner[(i+1)%4]
    for(let j=0;j<4;j++){
      const edge=(t:number)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      const p=edge(j/4),q=edge((j+1)/4)
      vertices.push(0,0,1,...p,1,...q,1, 0,0,0,...q,0,...p,0)
      for(const z of [0,.5]){
        vertices.push(...p,z+.5,...p,z,...q,z+.5, ...q,z+.5,...p,z,...q,z)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  return geometry
}

export const plateVertex=`
  attribute vec4 centerSize,cutA,cutB,cutC,cutD,originSize;
  attribute vec2 ageSeed;
  uniform float motion;
  varying vec3 local,world,tint;
  varying vec2 patchCoord;
  varying float depth,temperature,seed,skin;
  mat2 turn(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    seed=ageSeed.y;
    float age=max(0.,ageSeed.x);
    float size=originSize.w;
    if(size<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float contact=cutB.w;
    float delay=.19*(1.-contact);
    float t=max(0.,age-delay);
    float split=smoothstep(0.,.29,t+.035);
    vec2 k=position.xy*.5+.5;
    vec3 dir=normalize(mix(mix(cutA.xyz,cutB.xyz,k.x),mix(cutD.xyz,cutC.xyz,k.x),k.y));
    depth=position.z;
    patchCoord=position.xy;
    // The exposed root is narrower and more irregular than the curved cap.
    float relief=sin(dot(dir,vec3(38.,27.,19.))+seed*31.)*.6+
                 sin(dot(dir,vec3(-17.,44.,-61.)))*.4;
    float root=.39+.22*fract(seed*81.);
    vec3 p=dir*mix(root,1.,depth)-originSize.xyz;
    // Chip the hard corners, broaden the middle and vary the cut faces.
    float corners=abs(position.x*position.y);
    float ridge=1.-abs(2.*depth-1.);
    p*=1.+split*(.23*relief+.26*ridge-.26*corners-.10);
    p+=split*.04*vec3(relief,sin(7.*relief+seed),cos(14.*dir.y+seed*51.));
    local=dir*mix(.38,1.,depth);
    tint=vec3(floor(cutC.w/256.)/225.,mod(cutC.w,256.)/225.,cutD.w);
    skin=(1.-smoothstep(0.,.42,age))*depth;
    float spin=t*(.43+2.25*fract(seed*37.))*motion;
    p.xy=turn(spin*sign(seed-.5))*p.xy;
    p.yz=turn(spin*(.4-seed*1.7))*p.yz;
    p.xz=turn(-spin*.62)*p.xz;
    world=centerSize.xyz+size*p*(1.-.09*split);
    // Smaller shards cool more quickly. The heat front reaches the back last.
    float cooling=.46+.51*min(1.,centerSize.w*3.6);
    temperature=cutA.w*exp(-t*(.21+.11*seed)/cooling)*smoothstep(-.06,.09,age-delay);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`

export const plateFragment=noise+`
  uniform vec3 sun;
  uniform float motion;
  varying vec3 local,world,tint;
  varying vec2 patchCoord;
  varying float depth,temperature,seed,skin;
  // Surface-locked, continuous 3D noise keeps cut faces from stretching.
  float ore(vec3 v){
    vec2 q=v.xy+floor(v.z)*vec2(37.,17.);
    float z=fract(v.z);
    return mix(noise2(q),noise2(q+vec2(37.,17.)),z*z*(3.-2.*z));
  }
  void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    n=normalize(mix(n,normalize(local),.87*skin));
    vec3 light=normalize(sun-world);
    vec3 eye=normalize(cameraPosition-world);
    float key=max(0.,dot(n,light));
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
    vec3 uv=local*6.8+seed*24.;
    float slope=ore(uv);
    float grain=ore(uv*6.7);
    float field=.48*slope+.26*ore(uv*2.65+slope)+.15*grain+.11*ore(uv*19.);
    float edge=max(abs(patchCoord.x),abs(patchCoord.y));
    float inner=1.-smoothstep(.7,.99,depth);
    float crust=1.-smoothstep(.47,.57,field);
    float cut=smoothstep(.91,1.,edge+.08*(grain-.5));
    float f=abs(field-.555+.048*inner);
    float aa=min(.05,.45*fwidth(field));
    float radius=.004+.018*temperature*temperature;
    float vein=(1.-smoothstep(radius,radius*2.+aa,f))*radius/(radius+aa);
    float pool=smoothstep(.55,.78,field+.073*inner+.22*(temperature-.87));
    float lava=clamp(.84*vein+.85*pool+.08*cut+.09*inner,0.,1.);
    vec3 basalt=mix(vec3(.16,.145,.156),vec3(.62,.56,.51),field*grain+.36*field);
    vec3 color=basalt*(vec3(.16,.19,.26)+sqrt(key)*vec3(1.15,.98,.81));
    color+=rim*vec3(.32,.4,.56)*(.34+key);
    color+=tint*(1.-inner)*(.22+.45*key)*field;
    color+=skin*tint*(.11+1.05*key+.74*rim)*(.22+field);
    color+=skin*vec3(.89,.56,.24)*pow(rim,.6)*(.52+.39*key);
    float melt=temperature*(.09+1.06*lava);
    vec3 magma=mix(vec3(.72,.065,.01),vec3(1.25,.47,.042),smoothstep(.28,.78,melt));
    magma+=vec3(.23,.53,.61)*smoothstep(.7,1.04,melt);
    color=mix(color,magma,smoothstep(.18,.63,melt)*(.72+.28*motion));
    color+=vec3(.43,.068,.01)*temperature*temperature*(.31+exp(-14.*f))*(1.-.5*crust);
    color+=vec3(.98,.31,.04)*rim*temperature*.38;
    gl_FragColor=vec4(color,1.);
  }`
