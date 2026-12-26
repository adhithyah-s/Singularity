import * as T from 'three'
import { seeded, starRadius, sun } from './shared'

// Templates for short-lived events. Only a faded group may relocate, so
// independent eruptions are irregular without jumping from frame to frame.
export function solarActivity(seed:number) {
  const random=seeded(seed)
  const sites:number[]=[], paths:number[]=[], timing:number[]=[]
  const front=sun.clone().normalize().negate()
  const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),front).normalize()
  const up=new T.Vector3().crossVectors(front,right)
  const normal=new T.Vector3()
  function site(angle:number,depth:number) {
    const r=Math.sqrt(1-depth*depth)
    normal.copy(front).multiplyScalar(depth)
      .addScaledVector(right,r*Math.cos(angle)).addScaledVector(up,r*Math.sin(angle))
    sites.push(normal.x,normal.y,normal.z)
  }

  // Small convection sparks over the disk and scattered outward sprays.
  for(let i=0;i<9600;i++){
    const spray=i<4200
    site(random()*Math.PI*2,spray ? .1+(random()-.5)*.24 : .12+random()*.88)
    const height=spray ? .008+.088*random()**3 : .002+.015*random()
    paths.push(height,(random()-.5)*height,.3+random()**3,0)
    timing.push(random(),.43+random()*.93,random()*103.,0)
  }

  // Each arc has its own clock. Sites can coincide or leave long quiet gaps.
  for(let i=0;i<32;i++){
    const angle=random()*Math.PI*2
    const height=.026+.08*random()**1.55
    const span=height*(.44+1.42*random())*(random()<.5?-1:1)
    const phase=random()*103
    const rate=1/(3.8+random()*6.4)
    const depth=.07+.08*random()
    for(let j=0;j<180;j++){
      const strand=random()**2
      site(angle+(random()-.5)*.012,depth+(random()-.5)*.036)
      paths.push(height*(1-.33*strand),span*(1-.23*strand),.4+random()*.62,1)
      timing.push(random(),.19+.26*random(),phase,rate)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(sites,3))
  geometry.setAttribute('pathData',new T.Float32BufferAttribute(paths,4))
  geometry.setAttribute('timing',new T.Float32BufferAttribute(timing,4))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.16)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,
    uniforms:{seconds:{value:0},diskPixels:{value:1},front:{value:front}},
    vertexShader:`
      uniform float seconds;
      uniform float diskPixels;
      uniform vec3 front;
      attribute vec4 pathData;
      attribute vec4 timing;
      varying float strength;
      varying float warmth;
      float variation(vec2 key){
        vec3 q=fract(key.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        float arch=pathData.w;
        float travel=timing.x+seconds*timing.y;
        float clock=mix(travel,timing.z+seconds*timing.w,arch);
        vec2 eventKey=vec2(timing.z,floor(clock));
        float age=fract(clock);
        float end=.52+.47*variation(eventKey+8.);
        float burst=smoothstep(0.,.14,age)*(1.-smoothstep(end*.65,end,age));
        float t=fract(travel);
        float angle=6.2831853*variation(eventKey);
        // Rotate the local normal about the stellar axis for this event.
        vec3 axial=front*dot(front,position);
        vec3 site=axial+(position-axial)*cos(angle)+cross(front,position)*sin(angle);
        float shape=4.*t*(1.-t);
        float lift=.45+.64*variation(eventKey+13.);
        float lean=variation(eventKey+39.)-.5;
        float rise=mix(t*(1.6-.6*t),shape*(.55+.45*burst),arch)*lift;
        vec3 tangent=normalize(cross(front,site));
        float offset=pathData.y*(mix(t,t-.5,arch)+lean*rise);
        offset+=.048*pathData.x*sin(10.*t+timing.z)*rise;
        vec3 radial=normalize(site+tangent*offset);
        vec3 location=radial*(1.001+rise*pathData.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(location,1.);
        float life=smoothstep(0.,.13,t)*(1.-smoothstep(.55,1.,t));
        float activity=mix(.45+.55*variation(eventKey+11.),burst,arch);
        strength=life*activity;
        warmth=t;
        gl_PointSize=clamp(diskPixels*.012*pathData.z,1.6,11.);
      }`,
    fragmentShader:`
      varying float strength;
      varying float warmth;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r2=dot(d,d);
        if(r2>1.) discard;
        float core=exp(-7.*r2);
        vec3 ember=mix(vec3(1.,.42,.04),vec3(1.,.13,.01),warmth);
        vec3 c=mix(ember,vec3(1.,1.,.89),smoothstep(.12,.82,core));
        gl_FragColor=vec4(c,strength*(.47*exp(-2.8*r2)+.83*core));
      }`
  })
  const sparks=new T.Points(geometry,material)
  sparks.position.copy(sun)
  sparks.scale.setScalar(starRadius)
  return sparks
}
