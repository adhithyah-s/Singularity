import { forecastMarkers,OrbitFrame,ribbon } from './trails'
import { ticksPerSecond,type Paths } from '../simulation/paths'
import * as T from 'three'
import { planets } from '../simulation/firstLight'
import type { Body } from '../simulation/gravity'
import type { Simulation } from '../core/simulation'
import { Overview } from './overview'
import { labelOffset,primary } from '../simulation/horizon'
import type { Impact } from '../simulation/collisions'
import { impactEffects } from './impacts'
import { supernovaField } from './supernova'
import type { Debris } from '../simulation/debris'
import { debrisField } from './debris'
import { orbitalDust } from './orbitalDust'
import type { RenderBudget } from './resolution'
import { horizonPass } from './horizon'
import { PlanetPalette } from './planetPalette'
import { PlanetSpin,ringTilt } from './planetSpin'
import { ringSheet } from './rings'
import { EclipseCasters } from './eclipses'
import { cometPlume } from './comet'
import { meteorStream } from './meteors'
import { polarLights } from './polarLights'
import { youngStar } from '../simulation/protostar'
import { nursery } from './nursery'
import { remnantField } from './remnantField'
import { compactField } from './compactField'
import { lightning } from '../simulation/weather'
import {vents} from '../simulation/volcano'
import {fountains} from './fountains'
import lavaSurface from './lava.glsl?raw'
import stormSurface from './storm.glsl?raw'
import planetSurface from './planetSurface.glsl?raw'
import { addAtmosphere } from './atmosphere'
import type { PlanetEditor } from './editor'
import { displayRadius,dominantStar } from '../simulation/placement'
import type { Pose } from './camera'
import type { Tracking } from './controls'
import type { createMaps } from './maps'
import { surface } from './shared'
import { stars } from './particles'
import noise from './noise.glsl?raw'
import photosphere from './photosphere.glsl?raw'
import planet from './systemPlanet.glsl?raw'
import sky from './systemSky.glsl?raw'

// Instantaneous two-body ellipse in the plane spanned by r and h × r.
// The N-body integration determines the planet's position independently.
function orbitGuide(color:T.Vector3){
  const radial=new T.Vector3(), transverse=new T.Vector3()
  const velocity=new T.Vector3(), h=new T.Vector3(), e=new T.Vector3()
  const conic=new T.Vector3()
  const material=new T.ShaderMaterial({
    uniforms:{radial:{value:radial},transverse:{value:transverse},conic:{value:conic},
      tint:{value:color},pixels:{value:new T.Vector2()},opacity:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 radial,transverse,conic;
      uniform vec2 pixels;
      varying float edge;
      varying float light;
      vec4 curve(vec2 u){
        vec3 q=(radial*u.x+transverse*u.y)*conic.x/(1.+dot(conic.yz,u));
        return projectionMatrix*modelViewMatrix*vec4(q,1.);
      }
      void main(){
        vec2 u=normalize(position.xy);
        vec4 a=curve(u), b=curve(u+.001*vec2(-u.y,u.x));
        vec2 d=normalize((b.xy*a.w-a.xy*b.w)*pixels);
        edge=(uv.x-.5)*2.;
        light=.29+.32*pow(max(0.,u.x),8.);
        a.xy+=vec2(-d.y,d.x)*edge*3.6*a.w/pixels;
        // Draw these annotations behind every solid silhouette.
        gl_Position=vec4(a.xy,a.w*.999999,a.w);
      }`,
    fragmentShader:`uniform vec3 tint; uniform float opacity; varying float edge,light;
      void main(){gl_FragColor=vec4(tint,opacity*light*exp(-edge*edge*6.));}`
  })
  const mesh=new T.Mesh(new T.RingGeometry(1,2,384),material)
  const uv=mesh.geometry.getAttribute('uv')
  for(let i=0;i<uv.count;i++) uv.setX(i,i<385?0:1)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  return {mesh,update(star:Body,body:Body,width:number,height:number){
    const mu=body.mass+star.mass
    mesh.position.fromArray(star.position)
    radial.fromArray(body.position).sub(mesh.position)
    velocity.set(...body.velocity).sub(e.fromArray(star.velocity))
    h.crossVectors(radial,velocity)
    radial.normalize()
    transverse.crossVectors(h,radial).normalize()
    // Relative elements describe the full separation. Each star traces
    // its own mass-scaled ellipse about the pair's common focus.
    if(body.star)mesh.position.lerp(e.fromArray(body.position),body.mass/mu)
    e.crossVectors(velocity,h).multiplyScalar(1/mu).sub(radial)
    conic.set(h.lengthSq()/mu*(body.star?star.mass/mu:1),e.dot(radial),e.dot(transverse))
    material.uniforms.pixels.value.set(width,height)
    return e.lengthSq()<.99 && conic.x>.02
  }}
}

export function createSystem(maps:ReturnType<typeof createMaps>,weatherOffset:T.Vector2,sim:Simulation){
  const scene=new T.Scene()
  // Allocate each effect on first visit and reuse its buffers on subsequent runs.
  let plume:ReturnType<typeof cometPlume>|undefined
  let meteors:ReturnType<typeof meteorStream>|undefined
  let eruptions:ReturnType<typeof fountains>|undefined
  let curtains:ReturnType<typeof polarLights>|undefined
  let remnant:ReturnType<typeof remnantField>|undefined
  let cradle:ReturnType<typeof nursery>|undefined
  let compact:ReturnType<typeof compactField>|undefined
  const camera=new T.PerspectiveCamera(32,1,.05,300)
  const effects=impactEffects(scene)
  const nova=supernovaField(scene)
  const fragments=debrisField(scene)
  const dustField=orbitalDust(scene,sim)
  const background=new T.Mesh(new T.PlaneGeometry(2,2),surface(noise+sky))
  const drift=new T.Vector2(), scale=new T.Vector2()
  const horizon=horizonPass(maps.disk.value,{nebula:maps.nebula.value,drift,scale})
  background.material.vertexShader='varying vec3 p; void main(){p=position;gl_Position=vec4(position.xy,1.,1.);}'
  Object.assign(background.material.uniforms,{drift:{value:drift},scale:{value:scale},nebula:maps.nebula})
  background.material.depthWrite=false
  background.frustumCulled=false
  background.renderOrder=5
  const field=stars()
  const projection=new T.Matrix4()
  field.material.uniforms.skyProjection={value:projection}
  field.frustumCulled=false
  field.renderOrder=-1
  const stellarSphere=new T.SphereGeometry(1,96,64)
  const billboard=new T.PlaneGeometry(12,12)
  const seconds={value:0}
  function makeStar(){
    const star=new T.Mesh(stellarSphere,surface(noise+photosphere))
    star.material.defines.SYSTEM_STAR=1
    const shared={seconds,tint:{value:new T.Vector3()},phase:{value:0},flare:{value:0}}
    Object.assign(star.material.uniforms,shared,{sun:{value:star.position},observer:{value:camera.position},solar:maps.solar,weatherOffset:{value:weatherOffset}})
    const halo=new T.Mesh(billboard,new T.ShaderMaterial({
      uniforms:{...shared,magnification:{value:1}},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:noise+`
        varying vec2 q;
        uniform float magnification,phase,seconds,flare;
        uniform vec3 tint;
        void main(){
          float r=length(q);
          // Compress only the light outside the disk as its apparent size grows.
          float h=max(0.,r-1.)*pow(magnification,1.55);
          vec2 dir=q/max(.01,r);
          if(h>5.) discard;
          float wind=seconds*.18+phase;
          float ray=noise2(dir*35.+h*.88-wind)*.65+noise2(dir*93.+h*1.1+wind)*.35;
          float loop=noise2(dir*8.+phase+seconds*.08);
          float arc=abs(h-.42*smoothstep(.39,.83,loop));
          vec3 corona=tint*tint;
          vec3 glow=tint*exp(-h*17.)*.93;
          glow+=corona*exp(-h*2.9)*(.48+ray*1.14);
          glow+=corona*exp(-h*.64)*(.13+.52*pow(ray,3.));
          glow+=tint*exp(-arc*36.)*ray*smoothstep(.04,.18,h);
          glow+=tint*exp(-abs(q.y)*35.-abs(q.x)*.38-h*.6)*.35;
          glow+=flare*vec3(.75,.85,1.)*exp(-h*1.3);
          float attenuation=pow(magnification,1.65);
          glow+=tint*.42*exp(-max(0.,r-1.)*52.)*(attenuation-1.)/sqrt(magnification);
          gl_FragColor=vec4(glow,(1.-smoothstep(3.5,5.,h))/attenuation);
        }`
    }))
    halo.renderOrder=1
    scene.add(star,halo)
    return {star,halo,shared}
  }
  scene.add(background,field)
  const sources=[makeStar()]
  const star=sources[0].star
  const sun={value:star.position}
  const red=new T.Vector3(1,.34,.12),gold=new T.Vector3(1,.68,.31),blue=new T.Vector3(.47,.73,1)
  let count=0
  function illuminate(state:Body,heat:number){
    if(count===sources.length) sources.push(makeStar())
    const {star,halo,shared}=sources[count++]
    star.visible=halo.visible=true
    star.position.fromArray(state.position)
    star.scale.setScalar(state.radius)
    halo.position.copy(star.position)
    halo.scale.copy(star.scale)
    shared.phase.value=state.id?state.id*2.4:T.MathUtils.smoothstep(state.mass,101,120)*.15
    shared.flare.value=heat
    if(state.neutron){
      shared.phase.value=1+state.id
      shared.flare.value+=.38
      return shared.tint.value.set(.25,.76,1.)
    }
    return shared.tint.value.copy(red).lerp(gold,T.MathUtils.smoothstep(state.mass,22,100))
      .lerp(blue,T.MathUtils.smoothstep(state.mass,100,230))
  }
  const colors=[new T.Vector3(1,.55,.26),new T.Vector3(.35,.68,1),new T.Vector3(.39,.88,.93)]
  const prediction=ribbon(new T.Vector3(1,.66,.22),true)
  const solarColor=new T.Vector3(1,.5,.17)
  const solarTrail=ribbon(solarColor)
  const solarGuide=orbitGuide(solarColor)
  const markers=forecastMarkers()
  const orbitFrame=new OrbitFrame()
  const showPaths=document.querySelector<HTMLInputElement>('#showPaths')!
  const forecast=document.querySelector<HTMLSelectElement>('#forecast')!
  scene.add(prediction.mesh,markers.mesh,solarTrail.mesh,solarGuide.mesh)
  const sphere=new T.SphereGeometry(1,80,48)
  function makeBody(i:number){
    const body=new T.Mesh(sphere,surface(planetSurface+stormSurface+lavaSurface+planet))
    Object.assign(body.material.uniforms,{vents:{value:vents},magmaTime:{value:0},basaltMap:{value:null},weatherMode:{value:0},strike:{value:new T.Vector4()}})
    const casters=new EclipseCasters()
    Object.assign(body.material.uniforms,{ringMap:maps.ringMap,sunSpread:{value:0},moon:{value:0},
      casterA:{value:casters.near},casterB:{value:casters.far}})
    const spin=new PlanetSpin()
    body.userData.spin=spin
    const palette=new PlanetPalette(sim.seed)
    body.userData.palette=palette
    Object.assign(body.material.uniforms,{pigment:{value:palette.pigment},variation:{value:palette.detail},frost:{value:0},
      companion:{value:new T.Vector3()},fillLight:{value:new T.Vector3()}})
    Object.assign(body.material.uniforms,{sun,center:{value:body.position},kind:{value:i},surfaceFrame:{value:spin.frame},heat:{value:0},climateMap:maps.climate,weatherTime:seconds})
    return Object.assign(body,{casters,atmosphere:addAtmosphere(body,camera.position)})
  }
  function shade(body:ReturnType<typeof makeBody>,id:number,t:number){
    const palette:PlanetPalette=body.userData.palette
    const uniforms=body.material.uniforms
    uniforms.kind.value=id-1
    let nearest=body.position.distanceTo(star.position),flux=0
    uniforms.fillLight.value.setScalar(0)
    // Shade with the strongest companion, keeping the shader cost fixed.
    for(let k=1;k<count;k++){
      const s=sources[k]
      const d=body.position.distanceTo(s.star.position)
      nearest=Math.min(nearest,d)
      const light=(s.star.scale.x*7/Math.max(.1,d))**2
      if(light>flux){
        flux=light
        uniforms.companion.value.copy(s.star.position)
        uniforms.fillLight.value.copy(s.shared.tint.value).multiplyScalar(1.45*flux/(.45+flux))
      }
    }
    uniforms.frost.value=palette.update(id,nearest,sim.seed)
    body.userData.spin.update(id,t,palette.detail)
    return palette.pigment
  }
  function makeWorld(i:number){
    const body=makeBody(i)
    const color=colors[i]?.clone()??new T.Vector3(1,.48,.22)
    const guide=orbitGuide(color)
    const trail=ribbon(color)
    scene.add(body,guide.mesh,trail.mesh)
    return {body,guide,trail,color}
  }
  const worlds=planets.map((_,i)=>makeWorld(i))
  const forming=makeBody(3)
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(
    Array.from({length:540},(_,i)=>Math.abs(Math.sin(43.21*i+19)*345.3)%1),3
  )),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{phase:{value:0},size:{value:1},tint:forming.material.uniforms.pigment},
    vertexShader:`
      uniform float phase,size;
      varying float strength;
      void main(){
        float t=fract(position.x+phase*(.45+position.y*.6));
        float r=(1.-t)*(1.-t);
        float a=position.z*6.283+phase*1.1+t*3.4;
        vec3 p=vec3(cos(a),sin(a)*.56,(position.y-.5)*.6)*(1.+r*6.);
        strength=sin(t*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=size*(1.+2.6*position.y);
      }`,
    fragmentShader:`uniform vec3 tint;varying float strength;void main(){
      gl_FragColor=vec4(tint*1.22+.19,strength*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));
    }`
  }))
  dust.frustumCulled=false
  scene.add(forming,dust)
  const tether=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),
    new T.LineBasicMaterial({color:0xffd38a,transparent:true,opacity:.82,depthWrite:false}))
  tether.frustumCulled=false
  tether.renderOrder=5
  scene.add(tether)
  const rings=ringSheet(maps.ringMap,sun,camera.position)
  rings.material.uniforms.seconds=seconds
  rings.rotation.copy(ringTilt)
  rings.renderOrder=3
  const target=new T.Vector3()
  const forward=new T.Vector3(0,0,1)
  const focusPoint=new T.Vector3()
  const breakupOrigin=new T.Vector3()
  let previousBreakup:Tracking['breakup']
  const captureShift=new T.Vector3()
  let previousSubject=-1,captureTime=-Infinity,captureDistance=0
  const overview=new Overview()
  let resets=sim.resets
  const correction=new T.Vector3()
  let editing=false,lastTime=0
  const ndc=new T.Vector3()
  const giantScreen=new T.Vector3()
  const moonScreen=new T.Vector2()
  const tidalAxis=new T.Vector3()
  function stretch(mesh:T.Object3D,state:Body,hole:Body|undefined,untilCapture:number){
    mesh.quaternion.identity()
    if(!hole||state.hole||untilCapture>=.55) return
    tidalAxis.fromArray(hole.position).sub(mesh.position)
    const distance=tidalAxis.length()/hole.radius
    if(distance>=3.2||distance===0) return
    const factor=1+(state.star?1.1:1.75)*(1-T.MathUtils.smoothstep(distance,1,3.2))
      *(1-T.MathUtils.smoothstep(untilCapture,.26,.55))
    const width=displayRadius(state)/Math.sqrt(factor)
    mesh.scale.set(width,width,displayRadius(state)*factor)
    mesh.quaternion.setFromUnitVectors(forward,tidalAxis.normalize())
  }
  const labels=document.querySelector<HTMLElement>('#planets')!.getElementsByTagName('button')
  function render(renderer:T.WebGLRenderer,states:readonly Body[],pose:Pose,t:number,{weights,breakup}:Tracking,paths:Paths,editor:PlanetEditor,time:number,impacts:Impact[],debris:Debris,budget:RenderBudget){
    const {width,height,clientWidth:w,clientHeight:h}=renderer.domElement
    const aspect=w/h
    const first=labelOffset(states)
    const galaxy=document.body.dataset.scene==='galaxy'
    const twins=document.body.dataset.scene==='twin-moons'
    const passage=document.body.dataset.scene==='comet-passage'
    const cometSlot=passage?states.findIndex(b=>b.id===4):-1
    const meteorSlot=document.body.dataset.scene==='meteor-shower'?states.findIndex(b=>b.id===2):-1
    const erupting=document.body.dataset.scene==='lava-fountains'
    const lava=erupting||document.body.dataset.scene==='lava-world'
    const lavaSlot=lava?states.findIndex(b=>b.id===1):-1
    const polar=document.body.dataset.scene==='polar-night'
    const storm=document.body.dataset.scene==='storm-eye'
    const weatherSlot=polar||storm?states.findIndex(b=>b.id===3):-1
    const jets=document.body.dataset.scene==='stellar-jets'
    const birth=jets||document.body.dataset.scene==='protostar'
    const nebula=document.body.dataset.scene==='planetary-nebula'
    const dwarf=nebula||document.body.dataset.scene==='white-dwarf'
    const stellarSpan=nebula?70:dwarf?34:jets?39:32
    let coreIndex=-1
    const nurserySlot=birth||dwarf?states.findIndex(youngStar):-1
    const inspiral=document.body.dataset.scene==='kilonova'
    const binary=inspiral||document.body.dataset.scene==='neutron-binary'
    const neutron=(id:number)=>binary?states.find((b,i)=>b.id===id&&b.neutron&&i!==editor.grabbed):undefined
    const pulsarA=neutron(4),pulsarB=neutron(5)
    const merger=impacts.find(e=>e.kind==='merge'&&e.kilonova)
    const giant=twins?states.findIndex(b=>b.id===3):-1
    const primaryStar=states.find(b=>b.star)
    const host=primary(states)
    const holeIndex=states.findIndex(b=>b.hole)
    const hole=states[holeIndex]
    const closeHole=!!hole&&weights[holeIndex-first]>.55
    const center=ndc.fromArray(host.position)
    while(worlds.length<states.length-first) worlds.push(makeWorld(worlds.length))
    seconds.value=t
    count=0
    const draft=editor.draft
    const sourceStar=draft?.star&&states[editor.grabbed]===primaryStar?draft:primaryStar
    const candidate=editor.preview
    paths.refresh(candidate,editor.balance)
    const tick=t*ticksPerSecond
    orbitFrame.clear()
    let fixedStar=-1
    for(let i=0;i<weights.length;i++){
      const slot=i+first
      if(weights[i]<=0||slot===editor.grabbed)continue
      if(states[slot].star){
        orbitFrame.follow(paths,slot,tick,weights[i])
        if(weights[i]===1)fixedStar=slot
      }else if(giant>=0&&states[slot].id<=5&&giant!==editor.grabbed){
        orbitFrame.follow(paths,giant,tick,weights[i])
      }
    }
    editor.followedStar=states[fixedStar]?.id??-1
    const anchor=orbitFrame.anchor
    const untilCapture=(slot:number)=>editor.grabbed===slot?Infinity:(paths.captureTick(slot)-tick)/ticksPerSecond
    for(let i=0;i<states.length;i++){
      const state=editor.grabbed===i&&draft?draft:states[i]
      if(!state.star) continue
      let flare=0
      for(const e of impacts) if(e.kind==='merge'&&e.survivor===state.id){
        const age=t-e.time
        flare+=e.absorbedStar?1.55*Math.exp(-age/1.65):.28*Math.exp(-age/.53)
      }
      const tint=illuminate(state,flare*(editor.reduced.matches ? .25 : 1))
      if(dwarf&&i===nurserySlot){
        coreIndex=count-1
        tint.set(.61,.85,1.)
      }
      if(pulsarA&&state===pulsarB)tint.set(.83,.52,1.)
      const source=sources[count-1]
      stretch(source.star,state,hole,untilCapture(i))
      source.halo.scale.setScalar(source.star.scale.x)
      if(i>=first) worlds[i-first].color.copy(tint)
    }
    if(!count) star.position.copy(center)
    while(worlds.length>states.length-first){
      const {body,guide,trail}=worlds.pop()!
      scene.remove(body,guide.mesh,trail.mesh)
      body.material.dispose()
      body.atmosphere.material.dispose()
      for(const mesh of [guide.mesh,trail.mesh]){mesh.geometry.dispose();mesh.material.dispose()}
    }
    let focus=weights.reduce((a,b)=>a+b,0)
    if(resets!==sim.resets){
      overview.reset()
      previousSubject=-1
      captureTime=-Infinity
      previousBreakup=undefined
      editing=false
      correction.setScalar(0)
      resets=sim.resets
    }
    const overviewCenter=overview.update(states,t,host)
    target.copy(overviewCenter).multiplyScalar(1-focus)
    // A followed planet has vanished. Coast with the cloud from the last
    // rendered focus point, then open out smoothly on simulation time.
    if(breakup){
      if(previousBreakup!==breakup) breakupOrigin.copy(focusPoint)
      const age=t-breakup.hit.time
      const fade=1-T.MathUtils.smootherstep(age,.38,3.35)
      focus=breakup.weight*fade
      const settle=T.MathUtils.smootherstep(age,0,.57)
      ndc.copy(breakupOrigin).lerp(target.fromArray(breakup.hit.position),settle*breakup.weight)
      target.copy(overviewCenter).lerp(ndc,fade).addScaledVector(ndc.fromArray(breakup.hit.velocity),age*focus)
    }
    previousBreakup=breakup
    dust.visible=!!draft&&editor.grabbed<0
    forming.visible=dust.visible&&!draft?.star
    tether.visible=editor.grabbed>=0&&!!editor.draft
    if(tether.visible){
      const ends=tether.geometry.getAttribute('position')
      ends.setXYZ(0,...editor.draft!.position)
      ends.setXYZ(1,editor.cursor.x,editor.cursor.y,editor.cursor.z)
      ends.needsUpdate=true
    }
    if(draft&&dust.visible){
      forming.position.fromArray(draft.position)
      forming.scale.setScalar(displayRadius(draft))
      dust.position.copy(forming.position)
      dust.scale.copy(forming.scale)
      if(draft.star) dust.material.uniforms.tint.value.copy(illuminate(draft,0))
      else shade(forming,draft.id,t)
      forming.material.uniforms.heat.value=candidate?1:.35
      dust.material.uniforms.phase.value=time*.001
      dust.material.uniforms.size.value=height/h
    }
    const selected=candidate?(editor.grabbed>=0?editor.grabbed:states.length):forecast.selectedIndex+first
    const solitaryHole=!!hole&&states.length===1
    prediction.mesh.visible=markers.mesh.visible=showPaths.checked&&(!!candidate||(selected>=first&&selected!==anchor&&!editor.draft&&!closeHole&&!solitaryHole))
    const scenicSlot=Math.max(cometSlot,meteorSlot,weatherSlot,nurserySlot,lavaSlot)
    const closeBinary=binary&&pose.zoom>1.025
    if(closeBinary&&!candidate&&states[selected]?.neutron)prediction.mesh.visible=markers.mesh.visible=false
    if(!candidate&&scenicSlot>=first&&selected===scenicSlot&&weights[scenicSlot-first]>.5){
      prediction.mesh.visible=markers.mesh.visible=false
    }
    const latest=impacts.at(-1)
    const sinceHit=latest?t-latest.time:Infinity
    if(!candidate&&sinceHit<.78&&latest?.kind==='merge'&&states[selected]?.id===latest.survivor){
      prediction.mesh.visible=markers.mesh.visible=false
    }
    const companion=first&&showPaths.checked&&editor.grabbed!==0?dominantStar(states,states[0]):undefined
    solarTrail.mesh.visible=!!companion?.mass&&!closeHole
    solarGuide.mesh.material.uniforms.opacity.value=.52*(1-focus)
    solarGuide.mesh.visible=!!companion?.star&&focus<1&&companion.id!==draft?.id&&solarGuide.update(companion,states[0],width,height)
    if(solarTrail.mesh.visible) solarTrail.update(paths,0,tick,w,h,orbitFrame)
    if(prediction.mesh.visible){
      prediction.update(paths,selected,tick,w,h,orbitFrame)
      markers.update(paths,selected,tick,height/h,orbitFrame)
    }
    rings.visible=false
    let framing=8.7,diskRoll=0
    for(let i=0;i<worlds.length;i++){
      const {body,guide}=worlds[i]
      const slot=i+first
      const held=editor.grabbed===slot
      const state=held&&editor.draft?editor.draft:states[slot]
      if((birth||dwarf)&&state.id===4&&state.star){
        const nova=state.neutron?sim.outbursts.find(e=>e.id===4):undefined
        const radius=nova?.radius??state.radius
        // Swing the disk's long axis up on narrow screens, then pull back
        // just enough to contain its projected horizontal diameter.
        // In landscape, leave space above the upper jet for the toolbar.
        const debrisDisk=dwarf&&!nebula
        const narrow=1-T.MathUtils.smoothstep(aspect,.58,1.43)
        // The debris plane tilts in the opposite direction to the natal disk.
        const roll=jets?.38*T.MathUtils.smoothstep(aspect,.82,1.53):(debrisDisk?-1.05:.91)*narrow
        const angle=debrisDisk?roll-.245:roll+.39
        const projected=jets?1.06:(debrisDisk?1.8:1.53)*Math.hypot(Math.cos(angle),.47*Math.sin(angle))
        const vertical=debrisDisk?1.78*Math.min(1,aspect)*Math.abs(Math.sin(angle)):1
        const wide=radius*stellarSpan*Math.min(1,aspect)**-.35*Math.max(1,vertical,projected/Math.max(1,aspect))
        const settle=nova?T.MathUtils.smootherstep(t-nova.time,1.65,6):state.neutron?1:0
        diskRoll=weights[i]*roll*(1.-settle)
        framing+=weights[i]*(wide-8.7)*(1.-settle)
      }else if(state.star) framing+=weights[i]*Math.max(0,state.radius*6.45-8.7)
      if(state.hole) framing+=weights[i]*(state.radius*11-8.7)
      body.position.fromArray(state.position)
      // Enlarge the tiny planets only in the overview, preserving distances.
      body.scale.setScalar(displayRadius(state))
      stretch(body,state,hole,untilCapture(slot))
      const kind=state.id-1
      const moon=twins&&(state.id===4||state.id===5)
      if(moon)framing-=weights[i]*3.85
      if(slot===giant)framing+=weights[i]*8.7*Math.max(0,(1.46/aspect)**.63-1)
      const uniforms=body.material.uniforms
      const comet=slot===cometSlot
      uniforms.weatherMode.value=slot===lavaSlot?(erupting?4:3):slot===weatherSlot?(polar?1:2):0
      if(slot===lavaSlot){
        uniforms.basaltMap.value=maps.crust()
        framing+=weights[i]*8.7*Math.max(0,(1/aspect)**.35-1)
      }
      if(storm&&slot===weatherSlot)lightning(uniforms.strike.value,t,editor.reduced.matches)
      if(slot===weatherSlot)framing+=weights[i]*8.7*Math.max(0,(.95/aspect)**.35-1)
      if(comet)framing+=weights[i]*(6.6+8.*Math.max(0,1.46/aspect-1))
      uniforms.moon.value=comet?2:moon?state.id-3:0
      uniforms.sunSpread.value=count?star.scale.x/Math.max(.001,body.position.distanceTo(star.position)):0
      if(kind===1){
        if(rings.parent!==body) body.add(rings)
        rings.visible=true
        rings.material.uniforms.center.value.copy(body.position)
        rings.material.uniforms.sunSpread.value=uniforms.sunSpread.value
      }
      body.visible=!state.star&&!state.hole
      if(state.hole) worlds[i].color.set(.99,.48,.21)
      if(body.visible){
        body.casters.update(state,sourceStar,states,editor.grabbed,draft)
        const pigment=shade(body,state.id,t)
        if(moon)worlds[i].color.set(state.id===4?1:.59,state.id===4?.68:.84,state.id===4?.34:1)
        else if(colors[kind]) worlds[i].color.copy(colors[kind])
        else worlds[i].color.copy(pigment).normalize().multiplyScalar(1.12)
      }
      body.material.uniforms.heat.value=kind>=3?Math.exp(-Math.max(0,tick-paths.start(slot))/(ticksPerSecond*2.5)):0
      worlds[i].trail.mesh.visible=showPaths.checked&&!held&&slot!==anchor&&!closeHole&&!solitaryHole&&!(galaxy&&state.star&&focus===0)&&!(slot===scenicSlot&&weights[i]>.5)
      if(worlds[i].trail.mesh.visible) worlds[i].trail.update(paths,slot,tick,w,h,orbitFrame)
      guide.mesh.material.uniforms.opacity.value=.52*(1-focus)
      if(galaxy&&state.star)guide.mesh.material.uniforms.opacity.value=0
      const source=moon&&giant>=0?states[giant]:dominantStar(states,state)
      guide.mesh.visible=showPaths.checked&&!held&&!source.hole&&!state.hole&&focus<1&&source.mass>0&&guide.update(source,state,width,height)
      if(closeBinary&&state.neutron)guide.mesh.visible=worlds[i].trail.mesh.visible=false
      target.addScaledVector(held?ndc.fromArray(states[slot].position):body.position,weights[i])
    }
    if(galaxy&&!candidate&&states[selected]?.star&&focus===0){
      prediction.mesh.visible=markers.mesh.visible=false
    }
    const yaw=pose.yaw, pitch=T.MathUtils.clamp(.48+pose.pitch,-1.51,1.51)
    const portrait=T.MathUtils.smoothstep(1-aspect,0,.4)
    let distance=T.MathUtils.lerp(Math.max(78,103/aspect),Math.max(125,60/aspect),portrait)
    if(binary){
      const age=merger?t-merger.time:0
      const spread=T.MathUtils.smootherstep(age,0,1.81)*(1-T.MathUtils.smootherstep(age,3.6,5.93))
      const opening=inspiral?14.2:17.9
      const span=editor.reduced.matches?(inspiral?23:opening):opening+spread*18
      distance=span/Math.min(1,aspect)
    }
    let offset=distance*Math.pow(framing/distance,focus)/Math.min(1,aspect)**(.65*focus)
    // When tracking passes from an infalling body to the hole, preserve the
    // last camera position and settle into the wider disk framing.
    if(closeHole&&!editor.reduced.matches&&!editor.active){
      if(previousSubject!==hole.id){
        const hit=impacts.find(e=>e.kind==='capture'&&e.absorbed===previousSubject&&e.survivor===hole.id)
        if(hit){
          captureTime=hit.time
          captureDistance=camera.position.distanceTo(focusPoint)
          captureShift.subVectors(focusPoint,target)
        }
      }
      const fade=1-T.MathUtils.smootherstep(t-captureTime,0,.95)
      target.addScaledVector(captureShift,fade)
      offset=T.MathUtils.lerp(offset,captureDistance,fade)
    }else captureTime=-Infinity
    const followed=weights.findIndex(weight=>weight>.55)
    previousSubject=followed<0?-1:states[followed+first].id
    // Assisted placement around a followed star moves along with it.
    // For other edits, hold the view steady and ease back on release.
    if(editing&&!editor.active) correction.subVectors(focusPoint,target)
    editing=editor.active&&!editor.followingPlacement
    if(editor.reduced.matches||editing||t===0) correction.setScalar(0)
    correction.multiplyScalar(Math.exp(-Math.min(50,Math.max(0,time-lastTime))/90))
    editor.settling=correction.lengthSq()>.00001
    if(!editing){
      focusPoint.copy(target)
      if(editor.settling) focusPoint.add(correction)
      camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
        .multiplyScalar(offset).add(focusPoint)
      camera.lookAt(focusPoint)
      camera.rotateZ(-.135-1.31*portrait*(1-focus)-diskRoll)
    }
    lastTime=time
    camera.aspect=aspect
    camera.zoom=pose.zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // Skip the second draw when the atmosphere would be subpixel.
    const polarBody=polar?worlds[weatherSlot-first]?.body:undefined
    if(polarBody)curtains??=polarLights()
    else curtains?.render(undefined,t,false,0)
    for(const {body} of worlds){
      if(!body.visible) continue
      const px=body.scale.x*h*camera.projectionMatrix.elements[5]/(2*camera.position.distanceTo(body.position))
      if(body===polarBody)curtains!.render(body,t,editor.reduced.matches,px)
      body.atmosphere.visible=px>12&&!body.material.uniforms.moon.value
      body.atmosphere.material.uniforms.strength.value=T.MathUtils.smoothstep(px,12,36)
    }
    for(let i=0;i<sources.length;i++){
      const {star,halo}=sources[i]
      if(i>=count){star.visible=halo.visible=false;continue}
      // Measure the core's glare relative to its initial tracking shot so
      // it retains a luminous rim until the viewer zooms in.
      const reference=i===coreIndex?stellarSpan*star.scale.x:distance
      halo.material.uniforms.magnification.value=Math.max(1,pose.zoom*reference/Math.max(.01,camera.position.distanceTo(star.position)))
      halo.quaternion.copy(camera.quaternion)
    }
    drift.set(.67*Math.sin(yaw),.38*Math.sin(pitch)+.18*focus)
    scale.set(Math.min(5.2,2.3*aspect),Math.min(3.6,5.2/aspect))
    projection.makeOrthographic(-scale.x,scale.x,scale.y,-scale.y,.1,30)
    field.position.set(drift.x,drift.y,0)
    field.material.uniforms.scale.value=Math.max(.56,height/1150)
    effects.render(impacts,t,camera,w,h,editor.reduced.matches)
    const subject=scenicSlot>=0&&editor.grabbed===scenicSlot&&draft?draft:states[scenicSlot]
    const volcanicBody=erupting&&lavaSlot>=first?worlds[lavaSlot-first]?.body:undefined
    if(volcanicBody)eruptions??=fountains()
    eruptions?.render(volcanicBody,lavaSlot>=0?subject:undefined,t,sim.seed,camera,height,budget.detail===0,editor.reduced.matches)
    if(cometSlot>=0)plume??=cometPlume(scene)
    if(meteorSlot>=0)meteors??=meteorStream(scene)
    if(nurserySlot>=0&&dwarf)remnant??=remnantField(scene,maps.disk.value,maps.shellMap)
    remnant?.render(dwarf&&nurserySlot>=0?subject:undefined,t,camera,height,budget.detail===0,editor.reduced.matches,nebula)
    if(nurserySlot>=0&&birth)cradle??=nursery(scene,maps.disk.value)
    cradle?.render(birth&&nurserySlot>=0?subject:undefined,t,sim.seed,camera,height,budget.detail===0,editor.reduced.matches,jets)
    plume?.render(cometSlot>=0?subject:undefined,sourceStar,t,camera,height,budget.detail===0)
    meteors?.render(meteorSlot>=0?subject:undefined,t,sim.seed,camera,height,editor.reduced.matches)
    if(binary||merger)compact??=compactField(scene)
    compact?.render(pulsarA,pulsarB,impacts,t,camera,height,budget.detail===0,editor.reduced.matches)
    nova.render(sim.outbursts,states,t,camera,w,h,editor.reduced.matches,budget.detail,!!(pulsarA&&pulsarB))
    fragments.render(debris,t,star.position,editor.reduced.matches,budget.detail)
    dustField.render(renderer,states,t,focus,editor.grabbed,budget)
    const data=renderer.domElement.dataset
    const effect=volcanicBody?(budget.detail===0?'12,000 droplets':'24,000 droplets'):
      dwarf&&nurserySlot>=0?(nebula?'3 gas shells':budget.detail===0?'24,000 fragments':'48,000 fragments'):''
    if(data.effect!==effect)data.effect=effect
    horizon.render(renderer,scene,camera,hole,t,impacts,editor.reduced.matches,budget.detail)
    // Display moon labels outside the giant's silhouette. The forecast
    // selector remains available when a moon crosses the disk or is hidden.
    let disk=0
    moonScreen.set(-1000,-1000)
    if(giant>=first){
      const host=worlds[giant-first].body
      giantScreen.copy(host.position).applyMatrix4(camera.matrixWorldInverse)
      disk=host.scale.x*h*camera.projectionMatrix.elements[5]/(-2*giantScreen.z)
      giantScreen.applyMatrix4(camera.projectionMatrix)
    }
    for(let i=0;i<labels.length;i++){
      const body=worlds[i].body
      ndc.copy(body.position).applyMatrix4(camera.matrixWorldInverse)
      const radius=body.scale.x*h*camera.projectionMatrix.elements[5]/(-2*ndc.z)
      ndc.applyMatrix4(camera.projectionMatrix)
      const x=(ndc.x+1)*w/2,y=(1-ndc.y)*h/2
      const label=labels[i]
      const state=states[i+first]
      const age=latest?.kind==='merge'&&state.id===latest.survivor?sinceHit:Infinity
      label.style.opacity=age<1?String(T.MathUtils.smoothstep(age,.52,1)):''
      const labelY=y+radius*(state.hole?2.4:state.id===2?2.65:1)+5
      label.hidden=editor.grabbed===i+first||ndc.z>1||ndc.z< -1||x<0||x>w||y<0||y>h||focus-weights[i]>.15
      if((nurserySlot===i+first||lavaSlot===i+first)&&weights[i]>.5)label.hidden=true
      if(closeBinary&&state.neutron)label.hidden=true
      if(giant>=first&&body.material.uniforms.moon.value&&weights[i]<.15){
        const separation=Math.hypot((ndc.x-giantScreen.x)*w/2,(ndc.y-giantScreen.y)*h/2)
        const free=Math.min(separation-disk-radius,Math.hypot(x-moonScreen.x,y-moonScreen.y))
        const opacity=T.MathUtils.smoothstep(free,48,79)
        label.hidden=!opacity||focus-weights[giant-first]>.15||ndc.z>1||ndc.z< -1||
          editor.grabbed===i+first||x<0||x>w||y<0||y>h
        label.style.opacity=String(opacity)
        if(!label.hidden)moonScreen.set(x,y)
      }
      if(!label.hidden){
        // Vertical arcs on narrow screens pass directly below the planet.
        // Move the name outward with its projected orbit, without a side flip.
        const shift=portrait*(1-focus)*T.MathUtils.clamp((x-w*.5)*.85,-61,61)
        const left=T.MathUtils.clamp(x+shift,42,w-42)
        label.style.setProperty('--leader',String(T.MathUtils.clamp(1-Math.abs(shift)/32,0,1)))
        // Keep projected names clear of the filmstrip and the left-hand actions.
        const footer=h<=540?150:left<Math.min(w,410)?(w<=365?330:290):195
        const above=labelY>h-footer
        label.classList.toggle('above',above)
        const top=above?(state.hole?Math.max(w<846?164:120,y-radius*2.28-55):y-radius-55):labelY
        label.style.transform='translate3d('+left+'px,'+top+'px,0) translateX(-50%)'
      }
    }
  }
  return {render,camera,dispose(){
    dustField.dispose()
    effects.dispose()
    plume?.dispose()
    meteors?.dispose()
    eruptions?.dispose()
    eruptions=undefined
    curtains?.dispose()
    cradle?.dispose()
    cradle=undefined
    remnant?.dispose()
    remnant=undefined
    compact?.dispose()
    compact=undefined
    curtains=undefined
    // A restored WebGL context must attach its draw objects to the scene again.
    plume=undefined
    meteors=undefined
    nova.dispose()
    fragments.dispose()
    horizon.dispose()
    forming.atmosphere.material.dispose()
    for(const {body} of worlds) body.atmosphere.material.dispose()
    for(const item of [background,field,...sources.flatMap(s=>[s.star,s.halo]),rings,forming,tether,dust,markers.mesh,prediction.mesh,solarTrail.mesh,solarGuide.mesh,...worlds.flatMap(w=>[w.body,w.guide.mesh,w.trail.mesh])]){
      item.geometry.dispose()
      item.material.dispose()
    }
  }}
}
