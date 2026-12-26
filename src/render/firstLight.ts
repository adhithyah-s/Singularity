import * as T from 'three'
import { seeded, sun, surface, starRadius } from './shared'
import { ringOrbit } from './ringMotion'
import { PlanetSpin,ringTilt } from './planetSpin'
import planetSurface from './planetSurface.glsl?raw'
import { addAtmosphere } from './atmosphere'
import { solarActivity } from './solarActivity'
import { sceneSeed } from '../core/seed'
import { Simulation } from '../core/simulation'
import { firstLightBodies, planets } from '../simulation/firstLight'
import { createSystem } from './system'
import { PlanetEditor } from './editor'
import { stars, iceDust } from './particles'
import { EclipseCamera, type Pose } from './camera'
import { controlView,type Tracking } from './controls'
import { createMaps } from './maps'
import { RenderBudget } from './resolution'
import type { Quality } from '../simulation/dust'
import { lighting } from './lighting'
import noise from './noise.glsl?raw'
import sky from './sky.glsl?raw'
import planet from './planet.glsl?raw'
import { ringSheet } from './rings'
import corona from './corona.glsl?raw'
import photosphere from './photosphere.glsl?raw'

function fragments() {
  const rand=seeded(1357)
  // Small facets need only two diffuse terms. Shade the instances in the
  // vertex pass instead of evaluating a physical material for every sample.
  const material=new T.ShaderMaterial({
    uniforms:{sun:{value:sun}},
    vertexShader:`
      uniform vec3 sun;
      varying vec3 ice;
      void main(){
        mat3 b=mat3(instanceMatrix);
        vec3 n=normal/vec3(dot(b[0],b[0]),dot(b[1],b[1]),dot(b[2],b[2]));
        n=normalize(mat3(modelMatrix)*b*n);
        vec3 pos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        vec3 l=normalize(sun);
        float d=length(pos-l*min(0.,dot(pos,l)));
        float key=max(0.,dot(n,l))*smoothstep(.88,1.12,d);
        float fill=max(0.,dot(n,vec3(.894,0.,.447)));
        ice=vec3(.026,.047,.085)+vec3(.75,.73,.69)*sqrt(key)+vec3(.14,.22,.37)*sqrt(fill);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:'varying vec3 ice; void main(){ gl_FragColor=vec4(ice,1.); }'
  })
  const count=4800
  // Subdivide the larger shards only. Displace by local position so
  // neighboring facets share vertices even on non-indexed geometry.
  const crystal=new T.IcosahedronGeometry(1,1)
  const vertices=crystal.getAttribute('position')
  const v=new T.Vector3()
  for(let i=0;i<vertices.count;i++){
    v.fromBufferAttribute(vertices,i)
    const ridge=Math.sin(5*v.x+8*v.y+11*v.z)*Math.cos(13*v.x-5*v.z)
    v.multiplyScalar(1+.19*ridge+.11*Math.sin(4*v.y+7*v.x))
    vertices.setXYZ(i,v.x,v.y,v.z)
  }
  crystal.computeVertexNormals()
  const detail=new T.InstancedMesh(crystal,material,count)
  const ice=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material,count)
  ice.count=detail.count=0
  const shard = new T.Object3D()
  for(let i=0;i<count;i++) {
    const a=rand()*Math.PI*2
    const r=2.4+rand()*1.64
    const size=.002+Math.pow(rand(),6)*.017
    shard.position.set(r*Math.cos(a),r*Math.sin(a),(rand()+rand()-1)*.13)
    shard.rotation.set(rand()*6,rand()*6,rand()*6)
    shard.scale.set(size,size*(.4+rand()*.32),size*(.75+rand()*.7))
    shard.updateMatrix()
    const layer=size>.009?detail:ice
    layer.setMatrixAt(layer.count++,shard.matrix)
  }
  return [ice,detail]
}

export class WebGLUnavailable extends Error {}

export function mountFirstLight(canvas: HTMLCanvasElement, fail:(error:unknown)=>void) {
  // Three reuses this canvas context. Keep its own opaque background
  // configuration and distinguish a missing context from later setup errors.
  const context=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'high-performance'})
  if(!context)throw new WebGLUnavailable('Unable to create a WebGL 2 context')
  const renderer = new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  const scene = new T.Scene()
  const rig=new EclipseCamera()
  const optics=new T.Scene()
  const drift=new T.Vector2()
  const source={value:rig.projectedSun}
  const radius={value:1}
  const size={value:0}
  renderer.autoClear=false
  const opticsPass=lighting(renderer)
  const skyPlane = new T.Mesh(new T.PlaneGeometry(40,40),surface(noise+sky))
  Object.assign(skyPlane.material.uniforms,{drift:{value:drift},source,radius,size})
  // Submit the sky after opaque bodies, at the back of the depth buffer.
  // The GPU can skip sky fragments covered by the planet, star and ice.
  const skyProjection={value:rig.backdrop.projectionMatrix}
  skyPlane.material.uniforms.skyProjection=skyProjection
  skyPlane.material.vertexShader=`
    uniform mat4 skyProjection;
    varying vec3 p;
    void main(){
      p=position;
      gl_Position=skyProjection*vec4(p,1.);
      gl_Position.z=gl_Position.w;
    }`
  skyPlane.material.depthWrite=false
  skyPlane.renderOrder=5
  skyPlane.frustumCulled=false
  const spin=new PlanetSpin()
  const world = new T.Mesh(new T.SphereGeometry(1,144,96),surface(planetSurface+planet))
  Object.assign(world.material.uniforms,{eye:{value:rig.eye},lens:{value:0},surfaceFrame:{value:spin.frame}})
  const light = new T.Mesh(new T.SphereGeometry(starRadius,144,96),surface(noise+photosphere))
  const observer=new T.Vector3()
  const atmosphere=addAtmosphere(world,observer)
  light.material.uniforms.observer={value:observer}
  const query=new URLSearchParams(location.search)
  const skySeed=query.get('sky')
  const fallback=query.has('scene')?sceneSeed('?seed='+encodeURIComponent(skySeed??''),42):undefined
  const sim=new Simulation(query.has('scene')&&skySeed?fallback!:sceneSeed(location.search,fallback),firstLightBodies())
  let seed=sim.seed
  let plasma=solarActivity(seed)
  light.material.uniforms.seconds=plasma.material.uniforms.seconds
  world.material.uniforms.weatherTime=plasma.material.uniforms.seconds
  light.material.uniforms.weatherOffset={value:new T.Vector2(seed&65535,seed>>>16).multiplyScalar(.001)}
  const maps=createMaps(renderer,light.material.uniforms.weatherOffset.value)
  light.material.uniforms.solar=maps.solar
  world.material.uniforms.climateMap=maps.climate
  skyPlane.material.uniforms.nebula=maps.nebula
  light.position.copy(sun)
  const starField=stars()
  starField.material.uniforms.skyProjection=skyProjection
  starField.renderOrder=-1
  starField.frustumCulled=false
  const dust=iceDust()
  // Tilt the entire ring as one plane. Its positive-Y half passes behind the planet.
  const rings = new T.Group()
  rings.rotation.copy(ringTilt)
  const sheet=ringSheet(maps.ringMap,world.material.uniforms.sun,observer)
  world.material.uniforms.ringMap=maps.ringMap
  world.material.uniforms.sunSpread=sheet.material.uniforms.sunSpread
  sheet.material.uniforms.sunSpread.value=starRadius/sun.length()
  sheet.renderOrder=1
  dust.renderOrder=2
  const ice=fragments()
  const animateIce=ice.map(ringOrbit)
  rings.add(sheet,dust,...ice)
  const flare=new T.Mesh(new T.PlaneGeometry(6,6),surface(noise+corona))
  Object.assign(flare.material.uniforms,{source,radius,size})
  flare.material.transparent=true
  flare.material.depthWrite=false
  flare.material.blending=T.AdditiveBlending
  flare.material.depthTest=false
  scene.add(light,plasma,world,rings,skyPlane,starField)
  optics.add(flare)

  let error=false
  renderer.debug.onShaderError = (gl,program,vs,fs) => {
    error=true
    fail([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)])
  }
  maps.bake()
  const labels=document.querySelector<HTMLElement>('#planets')!
  labels.replaceChildren(...planets.map(p=>{
    const label=document.createElement('button')
    label.textContent=p.name
    label.title='Follow '+p.name
    return label
  }))
  const system=createSystem(maps,light.material.uniforms.weatherOffset.value,sim)
  const editor=new PlanetEditor(canvas,system.camera,sim)
  canvas.addEventListener('webglcontextrestored',maps.bake)
  let lastWidth=0, lastHeight=0, lastRatio=0
  const budgets=[new RenderBudget(),new RenderBudget()]
  const quality=document.querySelector<HTMLSelectElement>('#quality')!
  const adaptive=document.querySelector<HTMLInputElement>('#adaptive')!
  const gl=renderer.getContext()
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  canvas.dataset.gpu=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
  renderer.info.autoReset=false
  function render(pose:Pose,seconds:number,time:number,overview:boolean,focus:Tracking){
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height || error) return
    if(seed!==sim.skySeed){
      seed=sim.skySeed
      scene.remove(plasma)
      plasma.geometry.dispose()
      plasma.material.dispose()
      plasma=solarActivity(seed)
      scene.add(plasma)
      light.material.uniforms.seconds=world.material.uniforms.weatherTime=plasma.material.uniforms.seconds
      light.material.uniforms.weatherOffset.value.set(seed&65535,seed>>>16).multiplyScalar(.001)
      maps.bake()
    }
    const budget=budgets[Number(overview)]
    budget.sample(time,!sim.paused,quality.value as Quality,adaptive.checked,!!canvas.dataset.inference)
    const ratio=Math.min(devicePixelRatio*budget.scale,1.5,Math.sqrt(budget.pixels/(width*height)))
    if(width!==lastWidth || height!==lastHeight || ratio!==lastRatio){
      renderer.setDrawingBufferSize(width,height,ratio)
      lastWidth=width
      lastHeight=height
      lastRatio=ratio
    }
    renderer.info.reset()
    opticsPass.begin(budget.detail)
    if(overview) system.render(renderer,sim.sample(),pose,seconds,focus,sim.paths,editor,time,sim.impacts,sim.debris,budget)
    else renderCloseup(pose,seconds,width/height)
    opticsPass.finish(pose.zoom,editor.reduced.matches)
    const data=canvas.dataset,info=renderer.info
    if(data.calls!==String(info.render.calls))data.calls=String(info.render.calls)
    if(data.stage!==String(budget.stage))data.stage=String(budget.stage)
    if(data.resources!==info.memory.geometries+'/'+info.memory.textures)data.resources=info.memory.geometries+'/'+info.memory.textures
    if(!error && canvas.dataset.ready!=='true') {
      const gl=renderer.getContext()
      if(gl.isContextLost() || gl.getError()!==gl.NO_ERROR) {
        fail(new Error('WebGL frame failed'))
        return
      }
      canvas.dataset.ready='true'
      document.querySelector<HTMLElement>('#problem')!.hidden=true
    }
  }
  function renderCloseup(pose:Pose,seconds:number,aspect:number){
    const w=rig.frame(pose,aspect,sun)
    observer.copy(rig.eye).multiplyScalar(1/rig.inverseDistance)
    for(const advance of animateIce) advance(seconds)
    spin.update(2,seconds)
    dust.material.uniforms.phase.value=seconds
    sheet.material.uniforms.seconds.value=seconds
    world.material.uniforms.lens.value=rig.inverseDistance
    radius.value=rig.radius
    size.value=w>1?starRadius/w:0
    flare.visible=w>1
    flare.position.set(0,0,0)
    // Keep space distant while the actual 3D ice travels across the lens.
    drift.set(.71*rig.eye.x,.56*rig.eye.y+.15*(1-rig.eye.z))
    starField.position.set(drift.x,drift.y,0)
    const scale=Math.max(.62,canvas.height/(2*rig.halfH*340))
    plasma.material.uniforms.seconds.value=seconds
    plasma.material.uniforms.diskPixels.value=size.value*canvas.height/(2*rig.halfH)
    starField.material.uniforms.scale.value=scale
    dust.material.uniforms.scale.value=scale
    renderer.clear()
    renderer.render(scene,rig.camera)
    renderer.render(optics,rig.backdrop)
  }

  // Release the old context's listeners and handles before Three recreates
  // its GL state. CPU geometry, simulation, camera pose and controls survive.
  function releaseGraphics(){
    system.dispose()
    maps.dispose()
    opticsPass.dispose()
    atmosphere.material.dispose()
    for(const layer of [skyPlane,starField,light,plasma,world,sheet,dust,flare]){
      layer.geometry.dispose()
      layer.material.dispose()
    }
    for(const layer of ice) {layer.geometry.dispose(); layer.dispose()}
    ice[0].material.dispose()
  }
  const onLost = (e:Event) => {
    e.preventDefault()
    releaseGraphics()
    canvas.dataset.ready='false'
    document.querySelector('#problem span')!.textContent='Graphics interrupted. Waiting for your browser to reconnect. Reload if the scene stays blank.'
    document.querySelector<HTMLElement>('#problem')!.hidden=false
  }
  canvas.addEventListener('webglcontextlost',onLost)
  const stopCamera=controlView(canvas,sim,(...args)=>{
    if(error)return
    try{render(...args)}catch(cause){error=true;fail(cause)}
  },editor)
  return () => {
    stopCamera()
    editor.dispose()
    labels.replaceChildren()
    canvas.removeEventListener('webglcontextrestored',maps.bake)
    canvas.removeEventListener('webglcontextlost',onLost)
    releaseGraphics()
    renderer.dispose()
  }
}
