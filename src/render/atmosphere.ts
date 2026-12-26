import * as T from 'three'
import atmosphere from './atmosphere.glsl?raw'

// Share the ground geometry and light uniforms. Taking the far intersection
// lets opaque terrain occlude the shell, including through the eclipse lens.
export function addAtmosphere(body:T.Mesh<T.SphereGeometry,T.ShaderMaterial>,observer:T.Vector3){
  const ground=body.material.uniforms
  const material=new T.ShaderMaterial({
    uniforms:{
      sun:ground.sun, observer:{value:observer}, center:{value:body.position},
      kind:ground.kind??{value:1}, pigment:ground.pigment??{value:new T.Vector3()},
      strength:{value:1},weatherMode:ground.weatherMode??{value:0}
    },
    vertexShader:`
      uniform vec3 observer;
      varying vec3 point,eyeRay,shell;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        point=world.xyz;
        shell=position;
        // Measure the ray in sphere coordinates even during tidal stretching.
        eyeRay=inverse(mat3(modelMatrix))*(observer-point);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:atmosphere,
    side:T.BackSide, transparent:true, blending:T.AdditiveBlending, depthWrite:false
  })
  const halo=new T.Mesh(body.geometry,material)
  halo.scale.setScalar(1.105)
  material.uniforms.extent={value:halo.scale.x}
  body.add(halo)
  return halo
}
