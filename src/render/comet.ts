import * as T from 'three'
import { CometFlow } from '../simulation/comet'
import type { Body } from '../simulation/gravity'
import { seeded } from './shared'
import vertexShader from './comet.vert.glsl?raw'

// A single draw for the ion filaments, dust fan and diffuse coma.
// Store initial phase and independent Gaussian offsets once on the GPU.
export function cometPlume(scene:T.Scene){
  const random=seeded(73194)
  const flow=new CometFlow()
  const count=26000
  const data=new Float32Array(count*3)
  const params=new Float32Array(count*3)
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(.00001,random())))*Math.sin(6.2831853*random())
  for(let i=0;i<count;i++){
    data[3*i]=normal()
    data[3*i+1]=normal()
    data[3*i+2]=normal()
    params[3*i]=random()
    params[3*i+1]=random()
    params[3*i+2]=random()
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(data,3))
  geometry.setAttribute('params',new T.BufferAttribute(params,3))
  const uniforms={away:{value:flow.away},lag:{value:flow.lag},time:{value:0},
    pixels:{value:0},activity:{value:0},power:{value:1}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader,
    fragmentShader:`
      varying vec3 light;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float a=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(light*a*a*a,1.);
      }`
  })
  const cloud=new T.Points(geometry,material)
  cloud.frustumCulled=false
  cloud.visible=false
  cloud.renderOrder=2
  scene.add(cloud)
  return {
    render(body:Body|undefined,star:Body|undefined,t:number,camera:T.PerspectiveCamera,height:number,eco:boolean){
      cloud.visible=!!body&&!!star
      if(!body||!star)return
      cloud.position.fromArray(body.position)
      flow.update(body,star)
      uniforms.time.value=t
      uniforms.activity.value=flow.activity
      uniforms.pixels.value=.5*height*camera.projectionMatrix.elements[5]
      uniforms.power.value=eco?1.65:1
      geometry.setDrawRange(0,eco?count*.5:count)
    },
    dispose(){scene.remove(cloud);geometry.dispose();material.dispose()}
  }
}
