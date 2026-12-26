import * as T from 'three'
import type { Impact } from '../simulation/collisions'
import { seeded } from './shared'
import noise from './noise.glsl?raw'

// Compress kinetic energy to a useful range for both rocky impacts and
// infall onto the Sun. These fragments are tracers with no simulated mass.
export const strength=(e:Impact)=>Math.min(1.45,.64+Math.log1p((e.kind==='merge'&&e.absorbedStar ? .024 : 4)*e.energy)/5.4)

export function impactEffects(scene:T.Scene){
  const rand=seeded(7729)
  const sparks=new T.InstancedBufferGeometry()
  sparks.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, 1,0,0, -1,1,0, 1,1,0
  ],3))
  sparks.setIndex([0,1,2,2,1,3])
  const seeds:number[]=[]
  for(let i=0;i<920;i++) seeds.push(rand()*Math.PI*2,rand()*2-1,rand(),rand())
  sparks.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  sparks.instanceCount=seeds.length/4
  const plane=new T.PlaneGeometry(2,2)
  const style={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}
  function burst(){
    const u={age:{value:0},power:{value:1},pixels:{value:new T.Vector2()},motion:{value:1},stellar:{value:0},shear:{value:new T.Vector3()},rocky:{value:0},phase:{value:0}}
    const debris=new T.Mesh(sparks,new T.ShaderMaterial({
      ...style,uniforms:u,
      vertexShader:`
        attribute vec4 seed;
        uniform vec2 pixels;
        uniform float age,power,motion,stellar,rocky,phase;
        uniform vec3 shear;
        varying vec2 uvTrail;
        varying float heat,alpha,bead;
        void main(){
          // Concentrate ejecta along the contact plane. A few hotter
          // fragments escape in either direction along the impact axis.
          float z=mix(seed.y*.22,seed.y,step(.68,seed.w));
          float az=seed.x+phase;
          vec3 d=vec3(cos(az)*sqrt(1.-z*z),sin(az)*sqrt(1.-z*z),z);
          float t=max(0.,age-.12*seed.w);
          bead=rocky*step(.71,fract(seed.x*81.));
          float speed=(1.1+7.6*seed.z*seed.z)*(.48+.72*power)*(1.-.27*bead);
          d+=shear*(.25+.95*seed.z);
          float radius=.52+stellar*1.3+speed*t/(1.+.33*t)-.32*rocky;
          float life=.68+2.9*seed.w;
          vec4 a=projectionMatrix*modelViewMatrix*vec4(d*radius,1.);
          vec4 b=projectionMatrix*modelViewMatrix*vec4(d*(radius-.055*speed/(1.+t)),1.);
          vec2 delta=(a.xy*b.w-b.xy*a.w)*pixels;
          vec2 tang=delta/max(.0001,length(delta));
          vec4 p=mix(a,b,position.y);
          vec2 side=vec2(-tang.y,tang.x);
          float width=1.35+2.7*seed.w*seed.w+bead*(3.+9.*seed.z);
          p.xy+=side*position.x*width*(1.-.86*position.y)*p.w/pixels;
          uvTrail=position.xy;
          heat=clamp(1.15-t/life+.24*seed.z,0.,1.);
          alpha=smoothstep(0.,.07,t)*(1.-smoothstep(.15*life,life,t))*power*motion;
          gl_Position=p;
        }`,
      fragmentShader:`
        varying vec2 uvTrail;
        varying float heat,alpha,bead;
        void main(){
          float core=exp(-uvTrail.x*uvTrail.x*4.-uvTrail.y*2.6);
          vec3 c=mix(vec3(1.,.09,.014),vec3(1.,.64,.14),heat);
          c+=vec3(.28,.58,.91)*pow(core*heat,3.);
          vec2 q=vec2(uvTrail.x,(uvTrail.y-.16)*4.);
          float molten=exp(-dot(q,q)*13.);
          vec3 drop=vec3(1.,.17,.023)*core+vec3(1.45,.98,.46)*molten;
          gl_FragColor=vec4(mix(c*core,drop,bead),alpha);
        }`
    }))
    const shock=new T.Mesh(plane,new T.ShaderMaterial({
      ...style,uniforms:u,
      vertexShader:`
        varying vec2 q;
        uniform float power,age,stellar;
        void main(){
          float r=.8+(.55+power)*6.*age/(1.+.62*age);
          q=position.xy;
          float extent=max(5.+stellar*(1.+2.4*age),r*1.32);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(q*extent,0.,1.);
        }`,
      fragmentShader:noise+`
        varying vec2 q;
        uniform float power,age,motion,stellar,rocky,phase;
        void main(){
          float r=.8+(.55+power)*6.*age/(1.+.62*age);
          vec2 p=q*max(5.+stellar*(1.+2.4*age),r*1.32);
          float d=length(p);
          float width=max(.045,fwidth(d)*.6);
          if(dot(q,q)>1.) discard;
          vec2 dir=p/max(.01,d);
          float turbulence=noise2(dir*7.+age*.3+phase)*.69+noise2(dir*21.+age+phase)*.31;
          float front=d-r*(.965+.067*turbulence+.115*rocky*(turbulence-.52));
          float fade=1.-smoothstep(.04,1.95,age);
          float edge=exp(-abs(front)/width);
          float gas=exp(-abs(front)*2.8)*(.28+turbulence);
          float pulse=smoothstep(0.,.14,age)*exp(-max(0.,age-.14)*4.9);
          vec3 color=vec3(1.,.39,.085)*gas*.58+vec3(1.,.78,.49)*edge*(.4+turbulence);
          color*=fade;
          color+=vec3(1.,.38,.065)*exp(-d*.84)*pulse*3.5;
          color+=vec3(1.,.81,.55)*pulse*exp(-abs(p.y)*18.-abs(p.x)*.38);
          if(rocky>.5){
            // A turbulent curtain viewed in the plane of the contact.
            float spray=noise2(dir*41.+phase+age*.4+p*1.4);
            float clumps=noise2(dir*15.+phase+d*.46);
            float arc=exp(-abs(front)/(.09+.11*r))*fade;
            float jets=pow(clumps,.8)*spray*spray;
            color*=.15+.49*turbulence;
            color+=vec3(1.,.24,.036)*arc*(.34+jets*2.4);
            color+=vec3(1.,.61,.22)*exp(-abs(front)*1.7)*jets*fade;
            color*=.57+.25*clumps;
          }
          if(stellar>.5){
            // Wind the plume around the remnant as the shell expands.
            float a=d*.55-age*1.4;
            vec2 w=mat2(cos(a),sin(a),-sin(a),cos(a))*dir;
            float gas=noise2(w*4.+d*.44-age)*.68+noise2(w*15.+d)*.32;
            float cloud=exp(-abs(d-(2.+age*1.85)*(.7+.6*gas))/(.65+.59*age));
            float spiral=pow(abs(w.x),3.)+.36;
            color+=mix(vec3(.99,.16,.04),vec3(.36,.65,1.),exp(-age*.73))*cloud
              *spiral*gas*gas*1.65*smoothstep(0.,.25,age)*(1.-smoothstep(.5,5.9,age));
          }
          gl_FragColor=vec4(color,power*motion*(1.-smoothstep(.8,1.,length(q))));
        }`
    }))
    for(const mesh of [shock,debris]){
      mesh.renderOrder=6
      mesh.frustumCulled=false
      mesh.visible=false
      scene.add(mesh)
    }
    return {u,shock,debris}
  }
  // Pool draw calls and share the particle seed buffer across bursts.
  const pool=[burst()]
  // Submit one transparent instance on the first system frame. This uploads
  // the shared geometry and compiles both programs before a live collision.
  let warm=false
  const axis=new T.Vector3(0,0,1),normal=new T.Vector3(),velocity=new T.Vector3(),eye=new T.Vector3()
  return {
    render(events:Impact[],time:number,camera:T.Camera,w:number,h:number,reduced:boolean){
      // Grow only for overlapping bursts. Even simultaneous low-energy
      // contacts get their own effect, sharing the same GPU buffers.
      let active=0
      while(active<events.length&&time-events[events.length-1-active].time<6) active++
      while(pool.length<active) pool.push(burst())
      for(let i=0;i<pool.length;i++){
        const {shock,debris,u}=pool[i]
        const e=events[events.length-1-i]
        if(e?.kind==='capture'||(e?.kind==='merge'&&e.kilonova)){
          shock.visible=debris.visible=false
          continue
        }
        if(!warm&&i===0&&!e){
          shock.visible=debris.visible=true
          u.motion.value=0
          u.pixels.value.set(w,h)
          continue
        }
        const age=e?time-e.time:Infinity
        const stellar=e?.kind==='merge'&&e.absorbedStar
        const rocky=e?.kind==='shatter'
        u.rocky.value=rocky?1:0
        u.phase.value=rocky?(e.planets[0]*3.737+e.planets[1]*.917)%6.283:0
        u.stellar.value=stellar?1:0
        shock.visible=age>=0&&age<(stellar?6:2)
        debris.visible=age>=0&&age<3.6
        if(!shock.visible&&!debris.visible) continue
        u.age.value=age
        u.power.value=strength(e)
        u.motion.value=reduced ? .28 : 1
        u.pixels.value.set(w,h)
        normal.fromArray(e.normal)
        shock.position.fromArray(e.contact).addScaledVector(velocity.fromArray(e.velocity),age)
        if(stellar) shock.position.fromArray(e.position).addScaledVector(velocity,age)
        debris.position.copy(shock.position)
        shock.quaternion.copy(camera.quaternion)
        debris.quaternion.setFromUnitVectors(axis,normal)
        shock.scale.setScalar(rocky ? .53+.43*e.radius:1)
        debris.scale.setScalar(rocky ? .68+.28*e.radius:1)
        if(rocky){
          // Tilt the sheet into the contact plane without flipping it
          // when the camera crosses the plane. Sparks retain 3D depth.
          eye.copy(axis).applyQuaternion(camera.quaternion)
          normal.addScaledVector(eye,.38*normal.dot(eye)).normalize()
          shock.quaternion.setFromUnitVectors(axis,normal)
        }
        u.shear.value.fromArray(e.shear).applyQuaternion(debris.quaternion.invert())
        debris.quaternion.invert()
      }
      warm=true
    },
    dispose(){
      plane.dispose()
      sparks.dispose()
      for(const {shock,debris} of pool){shock.material.dispose();debris.material.dispose()}
    }
  }
}
