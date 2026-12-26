import * as T from 'three'
import { ringTexture } from './rings'
import noise from './noise.glsl?raw'
import sky from './sky.glsl?raw'
import planet from './planet.glsl?raw'
import photosphere from './photosphere.glsl?raw'
import diskMap from './diskMap.glsl?raw'
import lavaMap from './lavaMap.glsl?raw'

// Evaluate the expensive, time-independent noise fields once on the GPU.
// Texture coordinates are anchored to each body, not the camera.
export function createMaps(renderer:T.WebGLRenderer,weatherOffset:T.Vector2){
  const quad=new T.PlaneGeometry(2,2)
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const scene=new T.Scene()
  const jobs:[T.Mesh<T.PlaneGeometry,T.ShaderMaterial>,T.WebGLRenderTarget][]=[]
  function field(shader:string,width:number,height:number,wrap:T.Wrapping){
    const target=new T.WebGLRenderTarget(width,height,{
      depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
      wrapS:wrap,wrapT:wrap===T.RepeatWrapping?T.ClampToEdgeWrapping:wrap
    })
    const pass=new T.Mesh(quad,new T.ShaderMaterial({
      uniforms:{weatherOffset:{value:weatherOffset}},
      defines:{BAKE_MAP:1},
      vertexShader:'varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 coord;\n'+noise+shader
    }))
    pass.frustumCulled=false
    jobs.push([pass,target])
    return {value:target.texture}
  }
  const nebula=field(sky,1536,1024,T.MirroredRepeatWrapping)
  const climate=field(planet,2048,1024,T.RepeatWrapping)
  const solar=field(photosphere,1024,1024,T.ClampToEdgeWrapping)
  const disk=field(diskMap,1024,768,T.RepeatWrapping)
  // Generate the two expensive surface maps only for presets that use them.
  let basalt:ReturnType<typeof field>|undefined
  function crust(){
    if(!basalt){
      basalt=field(lavaMap,2048,1024,T.RepeatWrapping)
      bake(jobs.length-1)
    }
    return basalt.value
  }
  let turbulence:ReturnType<typeof field>|undefined
  function shellMap(){
    if(!turbulence){
      turbulence=field(`
        void main(){
          vec2 p=(coord-.5)*3.;
          gl_FragColor=vec4(clouds(p*7.),noise2(p*5.),noise2(p*19.),1.);
        }`,1024,1024,T.MirroredRepeatWrapping)
      bake(jobs.length-1)
    }
    return turbulence.value
  }
  function bake(first=0){
    const previous=renderer.getRenderTarget()
    for(let i=first;i<jobs.length;i++){
      const [mesh,target]=jobs[i]
      scene.add(mesh)
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      scene.remove(mesh)
    }
    renderer.setRenderTarget(previous)
  }
  const ringMap={value:ringTexture()}
  return {nebula,climate,solar,disk,ringMap,shellMap,crust,bake:()=>bake(),dispose(){
    ringMap.value.dispose()
    for(const [mesh,target] of jobs){ mesh.material.dispose(); target.dispose() }
    quad.dispose()
  }}
}
