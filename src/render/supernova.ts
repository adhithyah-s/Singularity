import * as T from 'three'
import type { Body } from '../simulation/gravity'
import { shellLife,type Supernova } from '../simulation/supernova'
import { seeded } from './shared'
import noise from './noise.glsl?raw'

// The envelope coasts with the original momentum. The magnetic poles stay
// attached to the live body, which can move, merge or fall into a hole.
export function supernovaField(scene:T.Scene){
  const shell=new T.SphereGeometry(1,112,72)
  const plane=new T.PlaneGeometry(2,2)
  const random=seeded(8701)
  const seeds=[]
  for(let i=0;i<2600;i++){
    const a=random()*Math.PI*2,z=2*random()-1,r=Math.sqrt(1-z*z)
    seeds.push(Math.cos(a)*r,z,Math.sin(a)*r,random())
  }
  const streaks=new T.InstancedBufferGeometry()
  streaks.setAttribute('position',plane.getAttribute('position'))
  streaks.setIndex(plane.index)
  streaks.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  const style={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}
  const turbulence=noise+`
    float fog(vec3 v){
      vec2 p=v.xy+vec2(17.,31.)*floor(v.z);
      float z=fract(v.z);
      return mix(noise2(p),noise2(p+vec2(17.,31.)),z*z*(3.-2.*z));
    }
  `
  function burst(){
    const u={age:{value:0},phase:{value:0},light:{value:0},pixels:{value:new T.Vector2(1,1)}}
    const gas=new T.Mesh(shell,new T.ShaderMaterial({...style,uniforms:u,
      vertexShader:turbulence+`
        uniform float phase,age;
        varying vec3 dir,point;
        void main(){
          dir=position;
          vec3 p=dir*3.6+phase;
          float curl=fog(p)+.39*fog(3.*p)+.19*fog(6.*p);
          float distortion=.13*(curl-.75)+.16*(dir.y*dir.y-.4);
          point=(modelMatrix*vec4(dir*(1.+distortion*smoothstep(0.,1.5,age)),1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader:turbulence+`
        uniform float phase,age,light;
        varying vec3 dir,point;
        void main(){
          vec3 d=normalize(dir);
          float limb=1.-abs(dot(d,normalize(cameraPosition-point)));
          vec3 uv=d*4.2+phase;
          float cloud=fog(uv+.08*age);
          uv+=.73*vec3(cloud,fog(uv+9.),fog(uv-7.));
          float fold=.51*fog(uv*1.9)+.27*fog(uv*4.4)+.15*fog(uv*11.)+.07*fog(uv*26.);
          float ridge=abs(fold-.52);
          float threads=exp(-ridge*68.)+.56*exp(-abs(fold-.41)*85.);
          float smoke=smoothstep(.24,.73,fold)*(.08+.82*limb*limb);
          vec3 warm=mix(vec3(.77,.08,.034),vec3(1.,.56,.13),cloud);
          vec3 cold=mix(vec3(.29,.084,.66),vec3(.075,.72,1.),cloud);
          float ion=smoothstep(.39,.76,cloud+.2*d.y+.12*sin(phase+d.z*4.));
          vec3 hue=mix(warm,cold,ion*smoothstep(.32,2.4,age));
          float rim=pow(limb,5.);
          float veil=(.25+cloud)*(.10+.94*rim+.61*smoke);
          vec3 c=hue*(smoke*.73+threads*veil+.28*rim)+vec3(.5,.65,1.)*rim*threads*.4;
          gl_FragColor=vec4(c,light*(1.-smoothstep(4.,12.,age)));
        }`
    }))
    const sparks=new T.Mesh(streaks,new T.ShaderMaterial({...style,uniforms:u,
      vertexShader:`
        attribute vec4 seed;
        uniform float age;
        uniform vec2 pixels;
        varying vec2 q;
        varying float speed;
        void main(){
          q=position.xy;
          speed=seed.w;
          vec3 d=seed.xyz*(.52+.84*speed);
          vec4 a=projectionMatrix*modelViewMatrix*vec4(d,1.);
          vec4 b=projectionMatrix*modelViewMatrix*vec4(d*(1.-.14/(1.+age)),1.);
          vec2 v=(a.xy*b.w-b.xy*a.w)*pixels;
          vec4 p=mix(a,b,q.y*.5+.5);
          p.xy+=vec2(-v.y,v.x)/max(.001,length(v))*(2.+3.*speed)*p.w*q.x/pixels;
          gl_Position=p;
        }`,
      fragmentShader:`
        uniform float age,light;
        varying vec2 q;
        varying float speed;
        void main(){
          vec3 c=mix(vec3(1.,.34,.04),vec3(.36,.77,1.),smoothstep(.65,.96,speed));
          float tip=smoothstep(-1.,-.79,q.y);
          gl_FragColor=vec4(c,light*tip*exp(-q.x*q.x*5.-(q.y+1.)*1.8)*(1.-smoothstep(.4,4.6,age)));
        }`
    }))
    return {u,gas,sparks}
  }
  function pulsar(){
    const u={age:{value:0},light:{value:0},motion:{value:1},phase:{value:0},pole:{value:new T.Vector2()}}
    const rays=new T.Mesh(plane,new T.ShaderMaterial({...style,uniforms:u,
      vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:noise+`
        uniform vec2 pole;
        uniform float age,phase,light,motion;
        varying vec2 q;
        void main(){
          float r=length(q);
          float t=age*motion;
          float x=dot(q,pole),y=dot(q,vec2(-pole.y,pole.x));
          float beam=abs(y)/(.003+.077*abs(x));
          float pulse=.82+.18*cos(t*4.8+phase);
          float wave=noise2(vec2(y*86.,abs(x)*12.-t*3.));
          float jets=(exp(-beam*.89)*(.35+wave)+exp(-beam*4.)*.85)*(1.-smoothstep(.12,.92,abs(x)));
          float flare=smoothstep(0.,.16,age)*exp(-max(0.,age-.16)*1.92);
          vec3 c=vec3(.11,.51,1.)*(jets*pulse+exp(-13.*r)*.78);
          c+=vec3(.64,.93,1.)*(exp(-r*46.)*3.+exp(-abs(q.y)*260.-abs(q.x)*8.)*.46);
          c+=vec3(1.,.65,.34)*flare*(exp(-r*4.)*3.+exp(-abs(q.y)*90.-abs(q.x)*2.));
          gl_FragColor=vec4(c,light*(1.-smoothstep(.78,1.,r)));
        }`
    }))
    return {rays,u}
  }
  function attach(m:T.Mesh){
    m.frustumCulled=false
    m.visible=false
    m.renderOrder=6
    scene.add(m)
  }
  const clouds:ReturnType<typeof burst>[]=[],cores:ReturnType<typeof pulsar>[]=[]
  const velocity=new T.Vector3(),axis=new T.Vector3(),inverse=new T.Quaternion()
  let warm=false
  return {
    render(events:Supernova[],states:readonly Body[],time:number,camera:T.Camera,w:number,h:number,reduced:boolean,detail:number,pair=false){
      const gain=reduced ? .33:1
      if(warm&&!events.length&&!states.some(b=>b.neutron)){
        for(const b of clouds)b.gas.visible=b.sparks.visible=false
        for(const p of cores)p.rays.visible=false
        return
      }
      streaks.instanceCount=detail===0?900:2600
      while(clouds.length<Math.max(1,events.length)){
        const b=burst()
        attach(b.gas);attach(b.sparks);clouds.push(b)
      }
      for(const [i,b] of clouds.entries()){
        const e=events[i]
        b.gas.visible=b.sparks.visible=!!e||!warm
        if(!e)continue
        const age=time-e.time
        b.u.pixels.value.set(w,h)
        b.u.age.value=age
        b.u.phase.value=e.id*3.131+e.time%13
        b.u.light.value=gain
        b.gas.visible=age<shellLife
        b.sparks.visible=age<4.6
        b.gas.position.fromArray(e.position).addScaledVector(velocity.fromArray(e.velocity),age)
        b.sparks.position.copy(b.gas.position)
        const radius=e.radius+(8+Math.min(6,Math.sqrt(e.ejected)*.44))*age/(1+.145*age)
        b.gas.scale.setScalar(radius)
        b.sparks.scale.setScalar(radius)
      }
      let n=0
      inverse.copy(camera.quaternion).invert()
      for(const star of states){
        if(!star.neutron||(pair&&(star.id===4||star.id===5)))continue
        if(!cores[n]){const p=pulsar();attach(p.rays);cores.push(p)}
        const {rays,u}=cores[n++]
        const age=time-(events.find(e=>e.id===star.id)?.time??(time-12))
        const phase=star.id*2.38
        const angle=phase+time*(reduced?0:2.4)
        axis.set(.52+.47*Math.sin(angle),1.,.47*Math.cos(angle)).normalize().applyQuaternion(inverse)
        u.pole.value.set(axis.x,axis.y).normalize()
        u.phase.value=phase+(time-age)*4.8
        u.light.value=gain
        u.motion.value=reduced?0:1
        u.age.value=age
        rays.position.fromArray(star.position)
        rays.scale.setScalar((6.+star.radius*13.)*(1.+.27*Math.exp(-age)))
        rays.quaternion.copy(camera.quaternion)
        rays.visible=true
      }
      if(!warm&&!cores.length){const p=pulsar();attach(p.rays);cores.push(p)}
      for(let i=n;i<cores.length;i++)cores[i].rays.visible=!warm
      warm=true
    },
    dispose(){
      shell.dispose();streaks.dispose();plane.dispose()
      for(const b of clouds){b.sparks.material.dispose();b.gas.material.dispose()}
      for(const p of cores)p.rays.material.dispose()
    }
  }
}
