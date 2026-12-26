import * as T from 'three'
import {seeded} from '../core/seed'
import type {Body} from '../simulation/gravity'
import type {Impact} from '../simulation/collisions'
import wind from './neutronWind.vert.glsl?raw'
import ejecta from './kilonova.vert.glsl?raw'

export function compactField(scene:T.Scene){
  const count=48000,random=seeded(4243)
  const geometry=new T.BufferGeometry()
  const samples=new Float32Array(count*3),salt=new Float32Array(count*3)
  for(let i=0;i<samples.length;i+=3){
    samples[i]=random()
    samples[i+1]=random()
    samples[i+2]=2*(random()+random()+random()-1.5)
    salt[i]=random()
    salt[i+1]=random()
    salt[i+2]=random()
  }
  geometry.setAttribute('position',new T.BufferAttribute(samples,3))
  geometry.setAttribute('noiseSeed',new T.BufferAttribute(salt,3))
  const pixels={value:1}
  const style={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  function swarm(shader:string){
    const uniforms={time:{value:0},age:{value:0},motion:{value:1},winding:{value:1},
      centers:{value:new T.Vector2()},radii:{value:new T.Vector2()},energy:{value:0},pixels}
    const points=new T.Points(geometry,new T.ShaderMaterial({...style,uniforms,
      vertexShader:shader,
      fragmentShader:`varying vec3 light;
        void main(){
          vec2 q=gl_PointCoord*2.-1.;
          float a=max(0.,1.-dot(q,q));
          gl_FragColor=vec4(light*a*a*(.55+.58*a),1.);
        }`}))
    points.frustumCulled=false
    points.renderOrder=5
    scene.add(points)
    return {points,uniforms}
  }
  const pair=swarm(wind)
  const plane=new T.PlaneGeometry(2,2)
  function burst(){
    const cloud=swarm(ejecta)
    const flash=new T.Mesh(plane,new T.ShaderMaterial({...style,uniforms:cloud.uniforms,
      vertexShader:`varying vec2 q;
        void main(){
          q=position.xy*12.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(q,0.,1.);
        }`,
      fragmentShader:`uniform float age,energy; varying vec2 q;
        void main(){
          float r=length(q);
          float hot=exp(-age*1.5);
          vec3 color=mix(vec3(1.,.21,.032),vec3(.31,.68,1.),hot);
          float glow=exp(-r*(.59+hot))*(.74+hot*2.);
          float flare=exp(-abs(q.y)*17.-abs(q.x)*.37)*hot;
          float ring=exp(-abs(r-5.7*age)*8.)*hot;
          gl_FragColor=vec4(color*(glow+flare+ring*.38),energy*(1.-smoothstep(8.,12.,r)));
        }`}))
    // Draw after the remnant beam (6). Equal priorities can flip after a
    // graphics restart and change rounding in the blended colour buffer.
    flash.renderOrder=7
    scene.add(flash)
    return {...cloud,flash}
  }
  const bursts=[burst()]
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),v=new T.Vector3()
  const basis=new T.Matrix4()
  function orient(points:T.Points){
    // Use the instantaneous collision plane, including after a manual throw.
    x.normalize()
    y.crossVectors(x,v)
    if(y.lengthSq()<1e-10)y.crossVectors(x,Math.abs(x.y)<.9?v.set(0,1,0):v.set(1,0,0))
    y.normalize()
    z.crossVectors(x,y)
    points.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z))
  }
  return {
    render(a:Body|undefined,b:Body|undefined,events:Impact[],time:number,camera:T.PerspectiveCamera,
      height:number,eco:boolean,reduced:boolean){
      pixels.value=.5*height*camera.projectionMatrix.elements[5]
      geometry.setDrawRange(0,eco?count/2:count)
      const gain=(eco?1.69:1)*(reduced?.61:1)
      const {points,uniforms:u}=pair
      points.visible=!!a&&!!b
      if(a&&b){
        x.fromArray(a.position).sub(v.fromArray(b.position))
        const d=x.length(),fraction=a.mass/(a.mass+b.mass)
        points.visible=d>.001&&d<30
        points.position.fromArray(b.position).addScaledVector(x,fraction)
        v.fromArray(a.velocity).sub(y.fromArray(b.velocity))
        orient(points)
        u.centers.value.set(d*(1-fraction),-d*fraction)
        u.radii.value.set(a.radius,b.radius)
        u.time.value=time
        u.motion.value=reduced?.28:1
        u.energy.value=gain*(1-T.MathUtils.smoothstep(d,10,30))*(.49+.51*T.MathUtils.smoothstep(d,.72,4.6))
        u.winding.value=.84+.21/(1+d)
      }
      let n=0
      for(const e of events){
        if(e.kind!=='merge'||!e.kilonova)continue
        if(!bursts[n])bursts.push(burst())
        const cloud=bursts[n++]
        const age=Math.max(0,time-e.time)
        x.fromArray(e.normal)
        v.fromArray(e.shear)
        orient(cloud.points)
        cloud.points.position.fromArray(e.position).addScaledVector(v.fromArray(e.velocity),age)
        cloud.flash.position.copy(cloud.points.position)
        cloud.flash.quaternion.copy(camera.quaternion)
        cloud.uniforms.age.value=age
        cloud.uniforms.energy.value=gain*(1-T.MathUtils.smootherstep(age,1.7,5.94))
      }
      // Warm the merger shaders invisibly before the moment of contact.
      for(let i=0;i<bursts.length;i++){
        const c=bursts[i]
        c.flash.visible=c.points.visible=i<n||!!(a?.inspiral&&time<.12)
        if(i>=n)c.uniforms.energy.value=0
      }
    },
    dispose(){
      geometry.dispose()
      plane.dispose()
      for(const mesh of [pair.points,...bursts.flatMap(b=>[b.points,b.flash])]){
        mesh.removeFromParent()
        mesh.material.dispose()
      }
    }
  }
}
