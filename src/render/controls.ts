import { arrive, CameraFollow, duration, home, orbit, recenter, reveal, zoom, type Pose } from './camera'
import type { Simulation } from '../core/simulation'
import { attachClock } from '../ui/clock'
import type { PlanetEditor } from './editor'
import { bodyName } from '../simulation/placement'
import type { Shatter } from '../simulation/collisions'
import { labelOffset } from '../simulation/horizon'
import { HoleCharge } from './holeCharge'
import { connectHands } from '../ui/hands'
import { Expansion } from '../ui/expansion'
import { sound } from '../audio/sound'
import { activities, type Activity } from '../ui/activities'
import { controlsHelp, motionPreference } from '../ui/controlsHelp'
import { guidedDemo } from '../ui/demo'
import { snapshots } from '../ui/snapshots'
import { videoClips } from '../ui/videoClips'
import { observatory } from '../ui/observatory'
import { scenePicker } from '../ui/scenePicker'
import { recordings } from '../ui/recordings'
import type { Recording } from '../core/replay'
import { scenes,sceneId,type SceneId } from '../simulation/scenes'
import { sceneSeed } from '../core/seed'
import { presets } from './resolution'
import type { Quality } from '../simulation/dust'
import { ticksPerSecond } from '../simulation/paths'

type Motion = 'arrival' | 'eclipse' | 'return' | 'still'
export type Tracking={weights:number[],breakup?:{hit:Shatter,weight:number}}

export function controlView(canvas:HTMLCanvasElement, sim:Simulation, draw:(pose:Pose,seconds:number,time:number,overview:boolean,focus:Tracking)=>void,editor:PlanetEditor) {
  const abort=new AbortController()
  const opts={signal:abort.signal}
  const audio=sound(sim,editor,abort.signal)
  const metrics=document.querySelector<HTMLElement>('#metrics')!
  const quality=document.querySelector<HTMLSelectElement>('#quality')!
  const adaptive=document.querySelector<HTMLInputElement>('#adaptive')!
  function applyPreset(){
    const preset=presets[quality.value as Quality]
    sim.bodyLimit=preset.limit
    sim.paths.trailTicks=preset.trail*ticksPerSecond
    document.querySelector('#paths>span')!.textContent=preset.trail+' s trail'
    timings.length=reported=0
    request()
  }
  quality.addEventListener('change',applyPreset,opts)
  adaptive.addEventListener('change',applyPreset,opts)
  const timings:number[]=[]
  let reported=0
  const snapshot=snapshots(canvas,request,abort.signal)
  const media=motionPreference(abort.signal)
  editor.reduced=media
  for(const id of ['readouts','showPaths'])document.getElementById(id)!.addEventListener('change',request,opts)
  const params=new URLSearchParams(location.search)
  if(params.get('check')==='hands'&&params.get('view')==='system'){
    void import('../ui/handCheck').then(({handCheck})=>{
      if(!abort.signal.aborted)handCheck(canvas,sim,editor,abort.signal,request)
    })
  }
  let current:SceneId='first-light'
  observatory(abort.signal,()=>current,()=>sim.skySeed)
  let explicit=params.has('scene')
  let loading=false
  let viewChange:ViewTransition|undefined
  const aimPoint=document.querySelector<HTMLElement>('#keyAim')!
  const play=document.querySelector<HTMLButtonElement>('#play')!
  const reset=document.querySelector<HTMLButtonElement>('#reset')!
  const bar=document.querySelector<HTMLElement>('#camera')!
  const view=document.querySelector<HTMLButtonElement>('#overview')!
  const names=document.querySelector<HTMLElement>('#planets')!
  const buttons=Array.from(names.querySelectorAll('button'))
  const key=document.querySelector<HTMLElement>('#paths')!
  const tools=document.querySelector<HTMLElement>('#tools')!
  const guide=document.querySelector<HTMLDialogElement>('#guide')!
  controlsHelp(guide,abort.signal)
  const lesson=activities(sim,editor,choose,abort.signal)
  const clip=videoClips(canvas,audio.capture,request,abort.signal)
  const restore=document.querySelector<HTMLButtonElement>('#restore')!
  const full=document.querySelector<HTMLButtonElement>('#fullscreen')!
  const planet=document.querySelector<HTMLButtonElement>('#planetTool')!
  const star=document.querySelector<HTMLButtonElement>('#starTool')!
  const hole=document.querySelector<HTMLButtonElement>('#holeTool')!
  const charge=new HoleCharge(sim,editor,notice,()=>choose(false))
  const scale=new Expansion(sim,editor,request)
  let armed=false
  let mouseX=0,mouseY=0
  function choose(stellar:boolean,blackHole=false){
    scale.end()
    hands.reset()
    clearTouch()
    charge.cancel()
    editor.cancel()
    armed=blackHole
    editor.tool=stellar?'star':'planet'
    planet.setAttribute('aria-pressed',String(!stellar&&!armed))
    star.setAttribute('aria-pressed',String(stellar))
    hole.setAttribute('aria-pressed',String(armed))
    bar.querySelector('.createHint')!.textContent=armed?'Hold empty space for 0.65 s':stellar?'Hold to grow a star · Drag to throw':'Hold to create · Drag to throw'
    request()
  }
  function removeHole(){
    cancelEdit()
    sim.enqueue({type:'removeHole'})
    impactNote.hidden=true
  }
  hole.addEventListener('click',()=>{
    if(sim.bodies.some(b=>b.hole)) removeHole()
    else choose(false,!armed)
  },opts)
  function toggleHud(){
    restore.hidden=!restore.hidden
    document.body.classList.toggle('cinema',!restore.hidden)
  }
  function help(){
    if(guide.open){guide.close();return}
    cancelEdit()
    guide.showModal()
  }
  planet.addEventListener('click',()=>choose(false),opts)
  star.addEventListener('click',()=>choose(true),opts)
  restore.addEventListener('click',toggleHud,opts)
  document.querySelector('#hide')!.addEventListener('click',toggleHud,opts)
  document.querySelector('#help')!.addEventListener('click',help,opts)
  guide.addEventListener('click',e=>{if(e.target===guide) guide.close()},opts)
  const forecast=document.querySelector<HTMLSelectElement>('#forecast')!
  document.querySelector('#assist')!.addEventListener('click',()=>{editor.toggleAssist();request()},opts)
  forecast.replaceChildren(...buttons.map(b=>new Option(b.textContent!)))
  forecast.selectedIndex=1
  forecast.addEventListener('change',()=>{
    if(tracking>=0) track(forecast.selectedIndex)
    request()
  },opts)
  const closeDescription=canvas.getAttribute('aria-label')!
  let overview=false, tracking=-1, transition=1
  const weights=buttons.map(()=>0)
  const focus:Tracking={weights}
  const origin=weights.slice()
  let resets=sim.resets
  let revision=sim.revision
  let ids=sim.bodies.slice(labelOffset(sim.bodies)).map(b=>b.id)
  const stage=document.querySelector<HTMLButtonElement>('#stage')!
  const nova=document.querySelector<HTMLButtonElement>('#nova')!
  const novaText=nova.querySelector('span')!
  function novaTarget(){
    const selected=sim.bodies[forecast.selectedIndex+labelOffset(sim.bodies)]
    return selected?.star?selected:sim.bodies.find(b=>b.star)
  }
  function refreshNova(){
    const star=novaTarget()
    nova.hidden=!star
    if(!star)return
    const name=bodyName(star.id,true)
    nova.disabled=!!star.neutron||sim.replaying
    novaText.textContent=star.neutron?'Neutron star':'Supernova'
    nova.title=star.neutron?name+' · Pulsar remnant':'Explode '+name+' and leave a neutron star (N)'
  }
  forecast.addEventListener('change',refreshNova,opts)
  nova.addEventListener('click',()=>{
    const star=novaTarget()
    if(!overview||!star||star.neutron||sim.replaying||demo.active)return
    cancelEdit()
    if(tracking>=0&&ids[tracking]!==star.id)goHome()
    sim.enqueue({type:'supernova',id:star.id})
    if(sim.paused)sim.enqueue({type:'pause',value:false})
    request()
  },opts)
  let previousNova=sim.outbursts.at(-1)
  let previousSelection=-2,novaRevision=-1,wasReplaying=false
  let stagedSubject=-1
  const impactNote=document.querySelector<HTMLElement>('#impactNote')!
  let lastImpact=sim.impacts.at(-1)
  let noticeTimer=0
  function notice(message:string){
    impactNote.textContent=message
    impactNote.hidden=false
    clearTimeout(noticeTimer)
    noticeTimer=window.setTimeout(()=>impactNote.hidden=true,3000)
  }
  stage.addEventListener('click',()=>{
    scale.end()
    hands.reset()
    if(!sim.canStage()){
      notice('Two empty launch positions needed')
      return
    }
    charge.cancel()
    editor.cancel()
    if(tracking>=0||focus.breakup||pose.zoom!==1||pose.pitch||pose.yaw) goHome()
    if(!media.matches&&sim.speed<=1)stagedSubject=sim.nextId+1
    sim.enqueue({type:'stage'})
    if(sim.paused) sim.enqueue({type:'pause',value:false})
    request()
  },opts)
  function syncBodies(){
    if(revision===sim.revision) return
    revision=sim.revision
    const reset=resets!==sim.resets
    resets=sim.resets
    if(reset){
      cancelEdit()
      clearTimeout(noticeTimer)
      impactNote.hidden=true
      impactNote.textContent=''
      focus.breakup=undefined
    }
    const active=sim.bodies.some(b=>b.hole)
    hole.querySelector('span')!.textContent=active?'Remove hole':'Black hole'
    hole.querySelector('kbd')!.textContent=active?'X':'B'
    hole.title=active?'Remove black hole (X)':'Select and hold empty space, or hold B at the pointer'
    hole.setAttribute('aria-keyshortcuts',active?'X':'B')
    const hit=sim.impacts.at(-1)
    if(hit&&hit!==lastImpact){
      if(hit.kind==='capture'){
        // Several bodies can cross in one frame. Keep the Sun visible in
        // the notice even when a second capture follows immediately.
        const names:string[]=[]
        for(const e of sim.impacts){
          if(e.kind!=='capture'||e.survivor!==hit.survivor||hit.time-e.time>3) continue
          if(e.absorbed===0) names.unshift('Sun')
          else names.push(bodyName(e.absorbed,e.absorbedStar))
        }
        const list=names.length>4?names.slice(0,3).join(', ')+' and '+(names.length-3)+' more'
          :new Intl.ListFormat('en').format(names)
        notice('Black hole captured '+list)
      }else if(hit.kind==='merge'&&hit.kilonova)notice('Kilonova · Neutron stars merged')
      else notice(hit.kind==='shatter'
        ?hit.planets.map(id=>bodyName(id)).join(' and ')+' shattered into dust and asteroids'
        :bodyName(hit.absorbed,hit.absorbedStar)+' merged with '+bodyName(hit.survivor,true))
    }
    lastImpact=hit
    const previous=ids
    const first=labelOffset(sim.bodies)
    ids=sim.bodies.slice(first).map(b=>b.id)
    if(!reset&&ids.length===previous.length&&ids.every((id,i)=>id===previous[i])) return
    const remap=(id:number)=>{
      for(const event of sim.impacts) if(event.kind!=='shatter'&&event.absorbed===id) id=event.survivor
      return ids.indexOf(id)
    }
    const chosen=remap(previous[forecast.selectedIndex])
    const followed=remap(previous[tracking])
    const added=!reset&&ids.some(id=>!previous.includes(id))
    const wasTracking=tracking>=0
    if(wasTracking&&followed<0&&!media.matches&&!reset){
      const id=previous[tracking]
      const hit=sim.impacts.find(e=>e.kind==='shatter'&&e.planets.includes(id))
      if(hit?.kind==='shatter') focus.breakup={hit,weight:weights.reduce((a,b)=>a+b,0)}
    }
    tracking=followed
    const redistribute=(values:number[])=>{
      const old=values.slice()
      values.length=ids.length
      values.fill(0)
      previous.forEach((id,i)=>{
        const j=remap(id)
        if(j>=0) values[j]+=old[i]
      })
    }
    redistribute(weights)
    redistribute(origin)
    if(wasTracking&&tracking<0){
      transition=1
      weights.fill(0)
      origin.fill(0)
    }
    names.replaceChildren()
    forecast.replaceChildren()
    buttons.length=0
    ids.forEach((id,i)=>{
      const label=document.createElement('button')
      const {star:stellar,hole}=sim.bodies[i+first]
      label.textContent=bodyName(id,stellar,hole)
      label.classList.toggle('hole',!!hole)
      label.classList.toggle('stellar',!!stellar)
      label.title='Follow '+label.textContent
      label.setAttribute('aria-pressed',String(tracking===i))
      buttons.push(label)
      names.append(label)
      forecast.add(new Option(label.textContent))
    })
    forecast.disabled=!ids.length
    forecast.selectedIndex=added?ids.length-1:chosen>=0?chosen:Math.max(0,ids.indexOf(2))
    if(reset&&explicit&&!loading&&!demo.active){
      clearInput()
      editor.clearNotice()
      choose(false)
      if(current==='first-light'&&!overview){
        setView(false)
        forecast.selectedIndex=1
      }else frameScene()
    }
  }
  const updateClock=attachClock(sim,request,abort.signal)
  const fingers=new Map<number,{x:number,y:number}>()
  let touchTimer=0
  let touchStart:PointerEvent|undefined
  function clearTouch(){
    clearTimeout(touchTimer)
    touchStart=undefined
  }
  let pose={...home}, start={...home}, destination={...home}
  let motion:Motion='still'
  const follow=new CameraFollow()
  let frame=0, elapsed=0, previous=0, lastDraw=0
  let rendering=true

  function request(){
    if(!frame && !document.hidden && rendering) frame=requestAnimationFrame(tick)
  }
  function track(index:number,instant=false){
    scale.end()
    hands.reset()
    charge.cancel()
    editor.cancel()
    focus.breakup=undefined
    tracking=index
    if(index>=0) forecast.selectedIndex=index
    key.classList.toggle('wideGalaxy',current==='galaxy'&&index<0)
    transition=instant||media.matches?1:0
    buttons.forEach((button,i)=>{
      origin[i]=weights[i]
      if(transition===1) weights[i]=Number(index===i)
      button.setAttribute('aria-pressed',String(index===i))
    })
    request()
  }
  function setView(system:boolean){
    clearTouch()
    overview=system
    canvas.tabIndex=system?0:-1
    aimPoint.hidden=true
    canvas.dataset.view=system?'system':'eclipse'
    bar.dataset.view=canvas.dataset.view
    canvas.setAttribute('aria-label',system?scenes[current].title+'. Use arrow keys to aim, hold Enter to create or grab, or hold B for a black hole. Select a name to follow it.':closeDescription)
    view.querySelector('span')!.textContent=system?'Watch eclipse':'Explore orbits'
    names.hidden=!system
    tools.hidden=key.hidden=!system
    track(-1,true)
    change({...home})
  }
  function switchView(){
    if(current!=='first-light')return
    if(!media.matches && document.startViewTransition){
      const pending=viewChange=document.startViewTransition(()=>{
        if(pending!==viewChange)return
        setView(!overview)
        // The browser may pause animation callbacks during the snapshot.
        draw(pose,sim.seconds,performance.now(),overview,focus)
      })
    }else setView(!overview)
  }
  view.addEventListener('click',switchView,opts)
  names.addEventListener('click',e=>{
    const i=buttons.indexOf(e.target as HTMLButtonElement)
    if(i>=0) track(tracking===i?-1:i)
  },opts)
  function mode(value:Motion){
    follow.stop()
    motion=value
    elapsed=previous=0
    canvas.dataset.motion=value
    bar.dataset.motion=value
    play.querySelector('span')!.textContent=value==='eclipse'?'Skip intro':'Replay eclipse'
    bar.style.setProperty('--progress','0')
  }
  function tick(time:number) {
    frame=0
    const delta=lastDraw && time-lastDraw<100?time-lastDraw:1000/60
    if(lastDraw&&time>lastDraw&&time-lastDraw<250){
      if(timings.length>=120)timings.shift()
      timings.push(time-lastDraw)
    }
    lastDraw=time
    demo.update(time)
    sim.frame(time)
    scale.refresh()
    syncBodies()
    const selected=overview&&!demo.active?sim.bodies[forecast.selectedIndex+labelOffset(sim.bodies)]:undefined
    lesson.update(time,selected)
    const explosion=sim.outbursts.at(-1)
    if(explosion!==previousNova){
      if(explosion&&sim.seconds-explosion.time<.25)
        notice(bodyName(explosion.id,true)+' · Supernova · Neutron star formed')
      previousNova=explosion
    }
    if(previousSelection!==forecast.selectedIndex||novaRevision!==sim.revision||wasReplaying!==sim.replaying){
      wasReplaying=sim.replaying
      previousSelection=forecast.selectedIndex
      novaRevision=sim.revision
      refreshNova()
    }
    if(stagedSubject>=0){
      const index=ids.indexOf(stagedSubject)
      stagedSubject=-1
      if(index>=0&&overview&&!media.matches)track(index)
    }
    charge.update(time)
    editor.update(time)
    updateClock()
    updateReplay()
    if(motion!=='still'){
      // Do not count shader compilation, hidden tabs or a long stall as flight.
      if(previous) elapsed+=Math.min(50,Math.max(0,time-previous))
      previous=time
      const f=Math.min(1,elapsed/(motion==='arrival'?2000:motion==='eclipse'?duration:900))
      pose=motion==='arrival'?arrive(destination,f):motion==='eclipse'?reveal(f):recenter(start,f)
      if(motion==='eclipse') bar.style.setProperty('--progress',String(f))
      if(f===1){ pose=motion==='arrival'?destination:{...home}; mode('still') }
    }else if(follow.active){
      pose=follow.advance(pose,delta)
      if(!follow.active) canvas.dataset.motion='still'
    }
    if(transition<1){
      transition=Math.min(1,transition+Math.min(delta,50)/1450)
      const k=transition**3*(10+transition*(-15+6*transition))
      for(let i=0;i<weights.length;i++){
        weights[i]=origin[i]+(Number(i===tracking)-origin[i])*k
      }
    }
    if(focus.breakup&&sim.seconds-focus.breakup.hit.time>=3.35) focus.breakup=undefined
    demo.frame(pose)
    draw(pose,sim.seconds,time,overview,focus)
    if(canvas.dataset.sampleTime){
      canvas.dataset.response=(performance.now()-Number(canvas.dataset.sampleTime)).toFixed(1)
      delete canvas.dataset.sampleTime
    }
    if(time-reported>500||sim.paused){
      reported=time
      const sorted=timings.slice().sort((a,b)=>a-b)
      const dust=overview?canvas.dataset.effect||(Number(canvas.dataset.particles)>0?
        Number(canvas.dataset.particles).toLocaleString('en-US')+' particles · '+canvas.dataset.dust:'System'):'Eclipse'
      const frameTime=sim.paused?'Paused':sorted.length?'p95 '+sorted[Math.floor(sorted.length*.95)].toFixed(1)+' ms':'Measuring'
      const inference=canvas.dataset.inference
      metrics.textContent=dust+' · '+canvas.width+' × '+canvas.height+'\n'+frameTime+' · '+sim.bodies.length+' / '+sim.bodyLimit+' bodies'+
        (inference?'\nInference '+inference+' ms · Response '+(canvas.dataset.response??'—')+' ms':'')
      metrics.title=canvas.dataset.gpu??''
    }
    snapshot()
    audio.update(overview,current)
    if(demo.active || !sim.paused || motion!=='still' || follow.active || transition<1 || charge.active || editor.active || (overview&&editor.settling)) request()
    else lastDraw=0
  }
  function change(next:Pose) {
    mode('still')
    pose=next
    request()
  }
  function aim(next:Pose){
    if(media.matches){change(next);return}
    if(motion!=='still') mode('still')
    follow.aim(next)
    canvas.dataset.motion='adjusting'
    request()
  }
  function interrupt(){
    if(motion==='still' && !follow.active) return
    mode('still')
  }
  function goHome(){
    if(overview){forecast.selectedIndex=Math.max(0,ids.indexOf(2));track(-1)}
    if(media.matches || motion==='eclipse') change({...home})
    else {
      start={...pose}
      mode('return')
      request()
    }
  }
  function replay(){
    if(overview) setView(false)
    mode('eclipse')
    request()
  }
  play.addEventListener('click',()=>motion==='eclipse'?goHome():replay(),opts)
  reset.addEventListener('click',goHome,opts)
  media.addEventListener('change',()=>{
    sim.enqueue({type:'pause',value:media.matches})
    request()
    if(media.matches) track(tracking,true)
    if(media.matches && (motion!=='still'||follow.active))change(motion==='arrival'?destination:{...home})
  },opts)
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts)
  canvas.addEventListener('pointerdown',e=>{
    aimPoint.hidden=true
    if(editor.pointer===-4)editor.cancel()
    if(scale.owner){scale.end();hands.reset()}
    if(editor.pointer===-2) hands.reset()
    if(charge.active){charge.cancel();return}
    if(editor.active) return
    clearTouch()
    if(e.pointerType==='mouse' && e.button!==2 && e.button!==0) return
    if(fingers.size>=2) return
    interrupt()
    if(overview&&e.button===0&&!fingers.size&&transition===1){
      if(armed){
        charge.begin(e.pointerId,e.clientX,e.clientY,e.timeStamp)
        if(charge.active) canvas.setPointerCapture(e.pointerId)
        request()
        return
      }
      if(e.pointerType!=='touch'||sim.canHold(sim.bodies[editor.hit(e)])){
        editor.begin(e)
        request()
        return
      }
      // A short swipe or a second finger remains a camera gesture.
      touchStart=e
      touchTimer=window.setTimeout(()=>{
        if(fingers.size===1&&fingers.has(e.pointerId)){
          fingers.delete(e.pointerId)
          canvas.classList.remove('drag')
          editor.begin(e)
          request()
        }
        clearTouch()
      },320)
    }
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.classList.add('drag')
  },opts)
  canvas.addEventListener('pointermove',e=>{
    if(editor.pointer===-4)return
    aimPoint.hidden=true
    mouseX=e.clientX
    mouseY=e.clientY
    if(e.pointerId===editor.pointer){editor.move(e);request();return}
    const old=fingers.get(e.pointerId)
    if(!old&&overview&&!editor.active&&e.pointerType==='mouse') editor.hover(e)
    if(!old) return
    if(touchStart){
      if(Math.hypot(e.clientX-touchStart.clientX,e.clientY-touchStart.clientY)<8) return
      clearTouch()
    }
    const x=e.clientX, y=e.clientY
    const goal=follow.destination(pose)
    const gain=1.75/Math.min(canvas.clientWidth,canvas.clientHeight)/goal.zoom
    if(fingers.size===1) aim(orbit(goal,(x-old.x)*gain,(y-old.y)*gain))
    else for(const [id,b] of fingers) {
      if(id===e.pointerId) continue
      const before=Math.hypot(old.x-b.x,old.y-b.y)
      if(before>5){
        const rotated=orbit(goal,(x-old.x)*gain*.5,(y-old.y)*gain*.5)
        aim(zoom(rotated,Math.hypot(x-b.x,y-b.y)/before))
      }
    }
    fingers.set(e.pointerId,{x,y})
  },opts)
  function up(e:PointerEvent){
    clearTouch()
    if(charge.owner===e.pointerId){
      if(e.type==='pointerup') charge.release(e.pointerId,e.timeStamp)
      else charge.cancel()
      request()
      return
    }
    if(e.pointerId===editor.pointer){
      if(e.type==='pointerup'){
        const released=editor.end(e)
        const first=labelOffset(sim.bodies)
        if(released>=first) forecast.selectedIndex=released-first
      }
      else editor.cancel()
      request()
      return
    }
    fingers.delete(e.pointerId)
    if(!fingers.size) canvas.classList.remove('drag')
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)
    canvas.addEventListener(type,up,opts)
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||editor.active||charge.active||scale.owner==='hands') return
    e.preventDefault()
    const pixels=(e.deltaY||(e.shiftKey?e.deltaX:0))*(e.deltaMode===1?16:e.deltaMode===2?400:1)
    if(e.shiftKey&&overview){
      if(transition===1&&!fingers.size&&pixels){
        interrupt()
        scale.wheel(e.clientX,e.clientY,pixels)
      }
      return
    }
    scale.end()
    aim(zoom(follow.destination(pose),Math.exp(-Math.sign(pixels)*Math.min(.22,Math.abs(pixels)*.0011))))
  },{...opts,passive:false})
  const keyboardAim=(timeStamp:number)=>({clientX:mouseX,clientY:mouseY,pointerId:-4,pointerType:'keyboard',timeStamp})
  function showAim(){
    mouseX=Math.max(10,Math.min(canvas.clientWidth-10,mouseX))
    mouseY=Math.max(10,Math.min(canvas.clientHeight-10,mouseY))
    aimPoint.style.left=mouseX+'px'
    aimPoint.style.top=mouseY+'px'
    aimPoint.hidden=false
  }
  canvas.addEventListener('focus',()=>{
    if(!overview||!canvas.matches(':focus-visible'))return
    mouseX=canvas.clientWidth*.35
    mouseY=canvas.clientHeight*.5
    showAim()
  },opts)
  canvas.addEventListener('blur',()=>{
    aimPoint.hidden=true
    if(editor.pointer===-4||charge.owner==='key')cancelEdit()
  },opts)
  canvas.addEventListener('keydown',e=>{
    if(!overview||e.altKey||e.ctrlKey||e.metaKey||fingers.size||transition<1||charge.active||scale.owner)return
    if(editor.active&&editor.pointer!==-4)return
    if(aimPoint.hidden&&e.key!=='Enter')return
    const step=e.shiftKey?4:20
    if(e.key==='ArrowRight')mouseX+=step
    else if(e.key==='ArrowLeft')mouseX-=step
    else if(e.key==='ArrowDown')mouseY+=step
    else if(e.key==='ArrowUp')mouseY-=step
    else if(e.key!=='Enter')return
    e.preventDefault()
    e.stopPropagation()
    showAim()
    if(e.key==='Enter'){
      if(e.repeat)return
      interrupt()
      if(armed)charge.begin('key',mouseX,mouseY,e.timeStamp)
      else editor.begin(keyboardAim(e.timeStamp))
    }else if(editor.pointer===-4)editor.move(keyboardAim(e.timeStamp))
    request()
  },opts)
  window.addEventListener('keyup',e=>{
    if(e.key==='Enter'){
      if(editor.pointer===-4)editor.end(keyboardAim(e.timeStamp))
      charge.release('key',e.timeStamp)
      request()
    }
    if(e.key.toLowerCase()==='b') charge.release('key',e.timeStamp)
  },opts)
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey) return
    if(document.querySelector('#library[open],#replaceSystem[open],#sceneLink[open]'))return
    if(e.key==='?'){if(!e.repeat) help();e.preventDefault();return}
    if(guide.open||e.target instanceof HTMLInputElement) return
    if(!e.repeat&&e.key.toLowerCase()==='v'){clip();return}
    if(!e.repeat&&e.key.toLowerCase()==='p'){document.querySelector<HTMLButtonElement>('#snapshot')!.click();return}
    if(!e.repeat&&e.key.toLowerCase()==='h'){toggleHud();return}
    if(!e.repeat&&e.key.toLowerCase()==='f'&&!full.hidden){full.click();return}
    if(editor.active||charge.active||scale.owner){
      if(e.key==='Escape') cancelEdit()
      return
    }
    if(e.target===forecast && (e.key.startsWith('Arrow')||e.key==='Home'||e.key==='End')) return
    const goal=follow.destination(pose)
    const step=.042/goal.zoom
    switch(e.key){
      case 'n': case 'N': if(overview&&!e.repeat&&!e.shiftKey)nova.click(); break
      case 'b': case 'B':
        if(overview&&!e.repeat&&!fingers.size&&transition===1){
          if(!mouseX&&!mouseY) notice('Move the pointer over empty space')
          else {interrupt();charge.begin('key',mouseX,mouseY,e.timeStamp);request()}
        }
        break
      case 'x': case 'X': if(overview&&!e.repeat&&sim.bodies.some(b=>b.hole)) removeHole();break
      case '1': case '2': if(overview&&!e.repeat) choose(e.key==='2'); break
      case 'a': case 'A': if(overview&&!e.repeat) editor.toggleAssist(); break
      case 'O': case 'o': if(!e.repeat) switchView(); break
      case 'ArrowLeft': aim(orbit(goal,-step,0)); break
      case 'ArrowRight': aim(orbit(goal,step,0)); break
      case 'ArrowUp': aim(orbit(goal,0,step)); break
      case 'ArrowDown': aim(orbit(goal,0,-step)); break
      case '+': case '=': aim(zoom(goal,1.1)); break
      case '-': aim(zoom(goal,1/1.1)); break
      case 'Home': goHome(); break
      case 'Escape': if(motion==='eclipse') goHome(); else interrupt(); break
      default:return
    }
    e.preventDefault()
  },opts)
  function cancelEdit(){scale.end(true);hands.reset();clearTouch();charge.cancel();editor.cancel();request()}
  window.addEventListener('resize',()=>{if(!demo.active)cancelEdit()},opts)
  window.addEventListener('blur',()=>{if(!demo.active)cancelEdit()},opts)
  document.addEventListener('visibilitychange',()=>{
    demo.suspend()
    if(!demo.active)cancelEdit()
    lastDraw=previous=0
    sim.suspend()
    if(document.hidden){cancelAnimationFrame(frame);frame=0}
    else request()
  },opts)
  canvas.addEventListener('webglcontextlost',()=>{
    rendering=false
    demo.stop()
    hands.stop()
    clearInput()
    sim.suspend()
    cancelAnimationFrame(frame)
    frame=lastDraw=previous=0
  },opts)
  canvas.addEventListener('webglcontextrestored',()=>{rendering=true;request()},opts)
  const hands=connectHands(editor,charge,scale,()=>overview&&rendering&&!document.querySelector('dialog[open]')&&(!charge.active||charge.owner==='hand')&&scale.owner!=='wheel'&&!armed&&!fingers.size&&transition===1,request,
    index=>sim.canHold(sim.bodies[index]),index=>{
      const first=labelOffset(sim.bodies)
      if(index>=first) forecast.selectedIndex=index-first
    })
  document.querySelector('#hands')!.addEventListener('click',()=>{if(!overview)setView(true)},opts)
  abort.signal.addEventListener('abort',hands.dispose)
  abort.signal.addEventListener('abort',()=>scale.end(true))
  const demo=guidedDemo(canvas,sim,editor,charge,scale,{
    confirmStart:replaceSystem,
    begin(){
      lesson.stop()
      hands.stop()
      if(current!=='first-light')selectScene('first-light')
      finishTransition()
      choose(false)
      sim.enqueue({type:'pause',value:false})
      sim.enqueue({type:'reset'})
      setView(false)
      if(!media.matches)replay()
    },
    system(){setView(true)},
    follow(id){track(ids.indexOf(id))},
    exit(finished){
      interrupt()
      if(finished){
        sim.enqueue({type:'pause',value:media.matches})
        sim.enqueue({type:'reset'})
        setView(true)
      }else if(sim.speed<1){
        sim.enqueue({type:'speed',step:1})
        if(sim.speed===.25)sim.enqueue({type:'speed',step:1})
      }
      request()
    }
  },abort.signal)
  const capture={...opts,capture:true}
  canvas.addEventListener('pointerdown',()=>demo.stop(),capture)
  canvas.addEventListener('wheel',()=>demo.stop(),capture)
  window.addEventListener('keydown',e=>{
    if(!demo.active||e.altKey||e.ctrlKey||e.metaKey)return
    if(['m','p','v','h','f','tab','shift'].includes(e.key.toLowerCase()))return
    if((e.key==='Enter'||e.key===' ')&&e.target instanceof HTMLButtonElement)return
    demo.stop()
  },capture)
  document.querySelector('#help')!.addEventListener('click',()=>demo.stop(),capture)
  function finishTransition(){
    viewChange?.skipTransition()
    viewChange=undefined
  }
  function clearInput(){
    cancelEdit()
    for(const id of fingers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    fingers.clear()
    canvas.classList.remove('drag')
    mouseX=mouseY=0
  }
  function frameScene(){
    const scene=scenes[current]
    setView(true)
    forecast.selectedIndex=ids.length?Math.max(0,ids.indexOf(2)):-1
    if(scene.follow>=0)track(ids.indexOf(scene.follow),true)
    change({...home,zoom:scene.zoom,pitch:scene.pitch})
  }
  const library=document.querySelector<HTMLDialogElement>('#library')!
  const confirm=document.querySelector<HTMLDialogElement>('#replaceSystem')!
  function replaceSystem(proceed:()=>void){
    const edited=sim.commands.some(({action})=>!['hold','cancel','scale'].includes(action.type)&&
      !(action.type==='endScale'&&action.cancel))
    if(!edited){proceed();return}
    confirm.returnValue='keep'
    confirm.addEventListener('close',()=>{if(confirm.returnValue==='replace')proceed()},{...opts,once:true})
    confirm.showModal()
  }
  function explore(id:SceneId,activity?:Activity){
    replaceSystem(()=>{
      library.close()
      guide.close()
      if(activity||media.matches||id===current){
        selectScene(id)
        if(activity)lesson.start(activity)
        return
      }
      function enter(){
        selectScene(id)
        if(media.matches)return
        destination={...pose}
        pose=arrive(destination,0)
        mode('arrival')
        request()
      }
      finishTransition()
      if(!document.startViewTransition){enter();return}
      const pending=viewChange=document.startViewTransition(()=>{
        if(viewChange!==pending)return
        viewChange=undefined
        enter()
        draw(pose,sim.seconds,performance.now(),overview,focus)
      })
    })
  }
  document.querySelector('#practice')!.addEventListener('click',()=>explore('sandbox','learn'),opts)
  const displayScene=scenePicker(abort.signal,()=>{
    demo.stop()
    clearInput()
  },explore)
  const updateReplay=recordings(sim,()=>current,(tape,shared)=>{
    replaceSystem(()=>{
      library.close()
      hands.stop()
      selectScene(tape.scene,false,tape,shared)
    })
  },request,abort.signal)
  function selectScene(id:SceneId,initial=false,tape?:Recording,shared=false){
    lesson.stop()
    finishTransition()
    clearInput()
    choose(false)
    current=id
    explicit=true
    displayScene(id)
    const scene=scenes[id]
    if(tape)sim.skySeed=tape.skySeed
    const seed=tape?.seed??(id==='first-light'?sim.skySeed:sceneSeed(location.search,scene.seed))
    loading=true
    sim.load(seed,scene.bodies(),media.matches)
    if(tape)sim.play(tape,shared)
    syncBodies()
    loading=false
    editor.followedStar=-1
    editor.clearNotice()
    lastDraw=0
    if(!tape&&id==='first-light'&&(!initial||params.get('view')!=='system')){
      setView(false)
      forecast.selectedIndex=1
      if(!media.matches)replay()
    }else frameScene()
    if(!initial){
      const url=new URL(location.href)
      if(!shared)url.hash=''
      url.searchParams.set('scene',id)
      url.searchParams.delete('view')
      // Retain the opening pattern on reload, even for an unseeded session.
      if(tape||!params.has('seed'))url.searchParams.set('sky',String(sim.skySeed))
      if(tape){
        url.searchParams.set('seed',String(tape.seed))
        url.searchParams.set('view','system')
      }
      history.replaceState(null,'',url)
    }
  }
  bar.hidden=false
  applyPreset()
  displayScene(current)
  sim.enqueue({type:'pause',value:media.matches})
  if(explicit)selectScene(sceneId(params.get('scene')),true)
  else if(params.get('view')==='system') setView(true)
  else if(media.matches) {mode('still');change({...home})}
  else replay()
  return ()=>{demo.stop();clearTouch();charge.cancel();clearTimeout(noticeTimer);abort.abort();cancelAnimationFrame(frame);confirm.close();guide.close();if(!restore.hidden) toggleHud()}
}
