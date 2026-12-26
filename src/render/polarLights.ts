import * as T from 'three'
import vertexShader from './polar.vert.glsl?raw'
import fragmentShader from './polar.frag.glsl?raw'

// Two sheets per hemisphere in a single draw. The planet's depth buffer
// hides the far side, leaving the tops of the curtains above the limb.
export function polarLights(){
  const strip=new T.PlaneGeometry(1,1,1024,5)
  const geometry=new T.InstancedBufferGeometry()
  geometry.index=strip.index
  geometry.setAttribute('position',strip.attributes.position)
  geometry.setAttribute('uv',strip.attributes.uv)
  geometry.instanceCount=4
  const uniforms={
    frame:{value:new T.Matrix3()},light:{value:new T.Vector3()},
    phase:{value:0},strength:{value:1}
  }
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.renderOrder=4
  mesh.frustumCulled=false
  return {
    render(body:T.Mesh<T.SphereGeometry,T.ShaderMaterial>|undefined,t:number,reduced:boolean,pixels:number){
      mesh.visible=!!body&&pixels>14
      if(!body){mesh.removeFromParent();return}
      if(mesh.parent!==body)body.add(mesh)
      uniforms.frame.value.copy(body.material.uniforms.surfaceFrame.value).transpose()
      uniforms.light.value.copy(body.material.uniforms.sun.value).sub(body.position).normalize()
      uniforms.phase.value=t*(reduced?.19:.74)
      uniforms.strength.value=T.MathUtils.smoothstep(pixels,14,96)*(reduced?.78:1)
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}
  }
}
