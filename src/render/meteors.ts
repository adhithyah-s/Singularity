import * as T from 'three'
import {entries} from '../simulation/meteors'
import {displayRadius,type Body} from '../simulation/gravity'
import vertexShader from './meteor.vert.glsl?raw'
import fragmentShader from './meteor.frag.glsl?raw'

export function meteorStream(scene:T.Scene){
  const strip=new T.PlaneGeometry(1,1,28,1)
  const geometry=new T.InstancedBufferGeometry()
  geometry.index=strip.index
  geometry.setAttribute('position',strip.attributes.position)
  geometry.setAttribute('uv',strip.attributes.uv)
  const uniforms={time:{value:0},pixels:{value:1},intensity:{value:1}}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending
  })
  const stream=new T.Mesh(geometry,material)
  stream.frustumCulled=false
  stream.renderOrder=4
  stream.visible=false
  scene.add(stream)
  let lastSeed=-1
  function populate(seed:number){
    // Fixed slots let us refresh the seed without resizing GPU buffers.
    const events=entries(seed).flatMap(event=>[0,-1,1].map(branch=>({...event,branch})))
    function fill(key:string,size:number,values:(event:typeof events[number])=>number[]){
      const data=new Float32Array(events.flatMap(values))
      const buffer=geometry.getAttribute(key)
      if(buffer){
        buffer.array.set(data)
        buffer.needsUpdate=true
      }else geometry.setAttribute(key,new T.InstancedBufferAttribute(data,size))
    }
    fill('begin',3,e=>e.start.toArray())
    fill('finish',3,e=>e.end.toArray())
    fill('life',4,e=>[e.offset,e.period,e.duration,e.power])
    fill('branch',1,e=>[e.branch])
    geometry.instanceCount=events.length
    lastSeed=seed
  }
  return {
    render(body:Body|undefined,t:number,seed:number,camera:T.PerspectiveCamera,height:number,reduced:boolean){
      stream.visible=!!body
      if(!body)return
      if(seed!==lastSeed)populate(seed)
      stream.position.fromArray(body.position)
      stream.scale.setScalar(displayRadius(body))
      uniforms.pixels.value=.5*height*camera.projectionMatrix.elements[5]
      uniforms.time.value=t
      uniforms.intensity.value=reduced?.64:1
    },
    dispose(){scene.remove(stream);geometry.dispose();material.dispose()}
  }
}
