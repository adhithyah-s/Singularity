import * as T from 'three'
import type { Simulation,Body } from '../core/simulation'
import type { RenderBudget } from './resolution'
import { displayRadius } from '../simulation/gravity'
import { dustSeeds,balancedCount,fallbackCount,dustCounts,type Quality } from '../simulation/dust'
import integrate from './dustStep.glsl?raw'
import vertex from './dustView.glsl?raw'

function compute(renderer:T.WebGLRenderer,seeds:ReturnType<typeof dustSeeds>){
  const side=Math.sqrt(seeds.positions.length/4)
  const target=()=>new T.WebGLRenderTarget(side,side,{
    count:2,depthBuffer:false,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
  const texture=(data:Float32Array<ArrayBuffer>)=>{
    const t=new T.DataTexture(data,side,side,T.RGBAFormat,T.FloatType)
    t.needsUpdate=true
    return t
  }
  const targets=[target(),target()]
  const scene=new T.Scene(),eye=new T.Camera()
  const u={locations:{value:texture(seeds.positions) as T.Texture},motion:{value:texture(seeds.velocities) as T.Texture},
    wells:{value:Array.from({length:6},()=>new T.Vector4())},
    speeds:{value:Array.from({length:6},()=>new T.Vector3())},radii:{value:new Float32Array(6)},
    count:{value:0},dt:{value:0},lag:{value:0},scaleEdit:{value:1},
    pivot:{value:new T.Vector3()},drift:{value:new T.Vector3()}}
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    glslVersion:T.GLSL3,uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:integrate
  }))
  quad.frustumCulled=false
  scene.add(quad)
  let write=0
  function step(dt:number,lag:number){
    const dest=targets[write]
    u.dt.value=dt
    u.lag.value=lag
    renderer.setRenderTarget(dest)
    renderer.render(scene,eye)
    u.locations.value=dest.textures[0]
    u.motion.value=dest.textures[1]
    write=1-write
  }
  function dispose(){
    for(const t of targets)t.dispose()
    quad.geometry.dispose()
    quad.material.dispose()
  }
  // Test both attachments once, before committing to GPU simulation.
  const prior=renderer.getRenderTarget(),inputs=[u.locations.value,u.motion.value]
  try{
    step(0,0)
    for(const [i,source] of [seeds.positions,seeds.velocities].entries()){
      const test=new Float32Array(4)
      renderer.readRenderTargetPixels(targets[0],0,0,1,1,test,undefined,i)
      if(test.some((v,k)=>v!==source[k]))throw Error('Float buffer unavailable')
    }
    return {u,step,dispose}
  }catch{
    dispose()
    return undefined
  }finally{
    renderer.setRenderTarget(prior)
    for(const t of inputs)t.dispose()
  }
}

export function orbitalDust(scene:T.Scene,sim:Simulation){
  const forced=new URLSearchParams(location.search).get('dust')==='analytic'
  let quality:Quality='balanced'
  let gpu:ReturnType<typeof compute>,reset=-1,simTime=0,base=0
  let scaling:Simulation['paths']['scale']
  const ids:number[]=[]
  const pair=()=>[new T.Vector3(),new T.Vector3()]
  const u={locations:{value:null as T.Texture|null},motion:{value:null as T.Texture|null},
    original:{value:pair()},center:{value:pair()},originVelocity:{value:pair()},pair:{value:false},
    scaleEdit:{value:1},pivot:{value:new T.Vector3()},fraction:{value:0},time:{value:0},
    opacity:{value:1},sizeScale:{value:1}}
  const dots=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms:u,vertexShader:vertex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    fragmentShader:`varying vec3 flux;void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(flux,exp(-dot(d,d)*16.));
    }`
  }))
  dots.frustumCulled=false
  dots.renderOrder=1
  dots.visible=false
  scene.add(dots)
  function clear(){
    gpu?.dispose()
    gpu=undefined
    u.locations.value=u.motion.value=null
    dots.geometry.dispose()
    dots.visible=false
    ids.length=0
    scaling=undefined
  }
  function start(renderer:T.WebGLRenderer,hosts:Body[],t:number,galaxy:boolean){
    const capable=!forced&&quality!=='eco'&&renderer.extensions.has('EXT_color_buffer_float')
    let data=dustSeeds(sim.seed,hosts,galaxy,capable?dustCounts[quality]:fallbackCount)
    if(capable){
      gpu=compute(renderer,data)
      if(!gpu)data=dustSeeds(sim.seed,hosts,galaxy,fallbackCount)
    }
    dots.geometry=new T.BufferGeometry()
    dots.geometry.setAttribute('tint',new T.BufferAttribute(data.colors,3))
    // GPU particles fetch positions by vertex index from the two textures.
    // Only the analytical fallback needs the extra two vertex buffers.
    if(!gpu){
      const initial=new T.BufferAttribute(data.positions,4)
      dots.geometry.setAttribute('position',initial)
      dots.geometry.setAttribute('initial',initial)
      dots.geometry.setAttribute('orbit',new T.BufferAttribute(data.velocities,4))
    }
    dots.material.defines=gpu?{}:{ANALYTIC:1}
    dots.material.needsUpdate=true
    const count=gpu?dustCounts[quality]:fallbackCount
    dots.geometry.setDrawRange(0,count)
    renderer.domElement.dataset.dust=gpu?'gpu':'analytic'
    renderer.domElement.dataset.particles=String(count)
    u.pair.value=galaxy&&hosts.length>1
    hosts.slice(0,2).forEach((host,i)=>{
      ids.push(host.id)
      u.original.value[i].fromArray(host.position)
      u.originVelocity.value[i].fromArray(host.velocity)
    })
    base=simTime=t
  }
  const tmp=new T.Vector3()
  function render(renderer:T.WebGLRenderer,states:readonly Body[],t:number,focus:number,held:number,budget:RenderBudget){
    if(reset!==sim.resets||quality!==budget.quality){
      quality=budget.quality
      clear()
      reset=sim.resets
      renderer.domElement.dataset.dust='off'
      renderer.domElement.dataset.particles='0'
    }
    // These tracking shots fill the sky with their own effects. Avoid an
    // unrelated asteroid belt that would reseed after a graphics restart.
    const preset=document.body.dataset.scene
    if(preset==='comet-passage'||preset==='meteor-shower'||preset==='polar-night'||preset==='storm-eye'
      ||preset==='lava-world'||preset==='lava-fountains'
      ||preset==='planetary-nebula'||preset==='white-dwarf'
      ||preset==='protostar'||preset==='stellar-jets'||preset==='neutron-binary'||preset==='kilonova'){
      dots.visible=false
      return
    }
    const bodies=states.filter((_,i)=>i!==held).sort((a,b)=>b.mass-a.mass)
    const hosts=bodies.filter(b=>b.star||b.hole)
    if(!hosts.length){dots.visible=false;renderer.domElement.dataset.particles='0';return}
    const galaxy=preset==='galaxy'
    if(!ids.length)start(renderer,hosts,t,galaxy)
    // Keep the simulated field continuous through automatic changes. Draw
    // fewer tracers first, then update the field at half rate if necessary.
    const drawn=Math.max(4096,(gpu?dustCounts[quality]:fallbackCount)*budget.dustFactor)
    dots.geometry.setDrawRange(0,drawn)
    if(renderer.domElement.dataset.particles!==String(drawn))renderer.domElement.dataset.particles=String(drawn)
    dots.visible=true
    u.time.value=t-base
    ids.forEach((id,i)=>u.center.value[i].fromArray((hosts.find(b=>b.id===id)??hosts[0]).position))
    u.sizeScale.value=Math.min(1.8,renderer.domElement.height/720)
    if(galaxy)u.sizeScale.value*=1.55
    u.opacity.value=(gpu?Math.sqrt(balancedCount/drawn):2.6)*(1-.91*focus)*(hosts[0].hole ? .39 : 1)
    const scale=sim.paths.scale
    if(scale){
      scaling=scale
      u.pivot.value.fromArray(scale.pivot)
    }
    u.scaleEdit.value=scale?.factor??1
    if(!gpu)return
    const prior=renderer.getRenderTarget()
    const g=gpu.u
    if(!scale&&scaling){
      g.pivot.value.copy(u.pivot.value)
      const drift=g.drift.value.setScalar(0)
      let mass=0
      for(const b of bodies){mass+=b.mass;drift.addScaledVector(tmp.fromArray(b.velocity),b.mass)}
      drift.divideScalar(mass)
      g.scaleEdit.value=scaling.factor
      gpu.step(0,0)
      g.scaleEdit.value=1
      scaling=undefined
    }
    const dt=budget.stage>=5?1/30:1/60
    g.count.value=Math.min(6,bodies.length)
    for(let i=0;i<g.count.value;i++){
      const b=bodies[i]
      g.wells.value[i].set(...b.position,b.mass)
      g.speeds.value[i].fromArray(b.velocity)
      g.radii.value[i]=displayRadius(b)
    }
    // Bound catch-up after staying in the separate eclipse view.
    if(t-simTime>dt*5)simTime=t-dt*4
    while(t-simTime>=dt-1e-9){
      gpu.step(dt,t-simTime-dt*.5)
      simTime+=dt
    }
    renderer.setRenderTarget(prior)
    u.fraction.value=t-simTime
    u.locations.value=g.locations.value
    u.motion.value=g.motion.value
  }
  // Keep the scene node for a context restore. The next frame will seed
  // fresh textures around the current hosts, without rewinding any bodies.
  return {render,dispose(){clear();reset=-1;dots.material.dispose()}}
}
