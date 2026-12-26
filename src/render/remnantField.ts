import * as T from 'three'
import type {Body} from '../simulation/gravity'
import {orbitalClock} from '../simulation/protostar'
import {seeded} from '../core/seed'
import noise from './noise.glsl?raw'
import gas from './shell.glsl?raw'
import shards from './shards.vert.glsl?raw'

export function remnantField(scene:T.Scene,pattern:T.Texture,shellMap:()=>T.Texture){
  const root=new T.Group()
  scene.add(root)
  const uniforms={age:{value:0},phase:{value:0},pixels:{value:1},power:{value:1},pattern:{value:pattern},
    turbulence:{value:null as T.Texture|null},flow:{value:new T.Vector2()}}
  const blend={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  const sphere=new T.SphereGeometry(1,144,96)
  const shells=[0,1,2].map(layer=>{
    const material=new T.ShaderMaterial({...blend,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{...uniforms,layer:{value:layer}},
      vertexShader:noise+`
        uniform float layer,age;
        varying vec3 dir;
        varying float limb;
        void main(){
          dir=position;
          vec3 p=position;
          float ripple=noise2(p.xy*5.+p.z*2.+layer+age*.05);
          float fold=1.+.125*(ripple-.5)+.04*(noise2(p.yz*14.+p.x*9.+ripple)-.5);
          float waist=.68+.57*sin(abs(p.x)*2.7);
          p.yz*=mix(1.,waist,.65);
          p*=vec3(13.8,8.8,8.8)*(1.+layer*.24)*fold;
          p*=1.+.026*sin(age*.35+layer);
          vec4 eye=modelViewMatrix*vec4(p,1.);
          limb=abs(dot(normalize(normalMatrix*position),normalize(eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }`,fragmentShader:gas})
    const mesh=new T.Mesh(sphere,material)
    mesh.frustumCulled=false
    mesh.rotation.y=(layer-1)*.29
    mesh.rotation.z=(layer-1)*.105
    root.add(mesh)
    return mesh
  })
  const random=seeded(459),count=48000
  const geometry=new T.BufferGeometry()
  const data=Float32Array.from({length:count*3},()=>random())
  geometry.setAttribute('position',new T.BufferAttribute(data,3))
  const disk=new T.Points(geometry,new T.ShaderMaterial({...blend,uniforms,vertexShader:shards,
    fragmentShader:`varying vec3 light;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        gl_FragColor=vec4(light*(exp(-9.*r)+.19*exp(-3.5*r)),1.);
      }`}))
  disk.frustumCulled=false
  root.add(disk)
  return {
    render(body:Body|undefined,t:number,camera:T.PerspectiveCamera,height:number,eco:boolean,reduced:boolean,nebula:boolean){
      root.visible=!!body
      if(!body)return
      root.position.fromArray(body.position)
      root.scale.setScalar(body.radius)
      root.rotation.z=nebula?.21:-.38
      for(const mesh of shells)mesh.visible=nebula
      disk.visible=!nebula
      uniforms.age.value=t*(reduced?.32:1)
      if(nebula){
        uniforms.turbulence.value??=shellMap()
        const cycle=uniforms.age.value*.16
        uniforms.flow.value.set(.097*Math.sin(cycle),.084*Math.sin(cycle*1.29))
      }
      uniforms.phase.value=orbitalClock(body,uniforms.age.value)
      uniforms.pixels.value=body.radius*.5*height*camera.projectionMatrix.elements[5]
      uniforms.power.value=(eco?1.72:1)*(reduced?.79:1)
      geometry.setDrawRange(0,eco?count/2:count)
    },
    dispose(){
      root.removeFromParent()
      for(const mesh of shells)mesh.material.dispose()
      sphere.dispose()
      disk.material.dispose()
      geometry.dispose()
    }
  }
}
