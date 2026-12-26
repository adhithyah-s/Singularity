import type { SceneId } from '../simulation/scenes'
import { Vector3 } from 'three'
import { mixer } from './mixer'
import type { Simulation } from '../core/simulation'
import type { PlanetEditor } from '../render/editor'
import type { Impact } from '../simulation/collisions'

const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x))
const key='singularity.sound'
export function sound(sim:Simulation,editor:PlanetEditor,signal:AbortSignal){
  const button=document.querySelector<HTMLButtonElement>('#sound')!
  const slider=document.querySelector<HTMLInputElement>('#volume')!
  const opts={signal}
  let muted=true,volume=.45
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'null')
    if(saved&&Number.isFinite(saved.volume)){
      muted=saved.muted!==false
      volume=clamp(saved.volume)
    }
  }catch{/* Private browsing can disable storage. */}
  let ctx:AudioContext|undefined,mix:ReturnType<typeof mixer>|undefined
  let previous:Impact|undefined,nextId=sim.nextId,resets=sim.resets
  const position=new Vector3(),velocity=new Vector3()
  const approaching=new Map<number,number>()
  let passAt=0,revision=sim.revision
  let nova=sim.outbursts.at(-1)
  function clear(){
    nova=sim.outbursts.at(-1)
    previous=sim.impacts.at(-1)
    nextId=sim.nextId
    approaching.clear()
    passAt=0
    mix?.reset()
  }
  function display(){
    button.setAttribute('aria-pressed',String(!muted))
    button.title=muted?'Enable sound (M)':'Mute sound (M)'
    button.setAttribute('aria-label',button.title)
    slider.value=String(Math.round(volume*100))
  }
  function gain(){mix?.volume(muted||document.hidden?0:volume)}
  function enable(){
    if(muted||document.hidden)return
    try{
      if(!ctx){
        ctx=new AudioContext()
        mix=mixer(ctx)
        clear()
      }
      if(ctx.state!=='running')void ctx.resume().catch(failed)
      gain()
    }catch{failed()}
  }
  function failed(){
    muted=true
    gain()
    display()
    button.title='Sound unavailable · Click to retry'
  }
  function save(){
    display()
    if(muted){clear();gain()}else enable()
    try{localStorage.setItem(key,JSON.stringify({muted,volume}))}catch{}
  }
  function toggle(){
    muted=!muted
    if(!volume)volume=.45
    save()
  }
  display()
  button.addEventListener('click',toggle,opts)
  slider.addEventListener('input',()=>{
    volume=slider.valueAsNumber/100
    muted=volume===0
    save()
  },opts)
  // A saved preference still waits for the first interaction on this page.
  const unlock=(e:Event)=>{
    if(e.target instanceof Node&&button.contains(e.target))return
    if(!muted&&ctx?.state!=='running')enable()
  }
  window.addEventListener('pointerdown',unlock,opts)
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement&&e.target.type==='search')return
    if(e.key.toLowerCase()==='m'&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
      if(!e.repeat)toggle()
    }else unlock(e)
  },opts)
  document.addEventListener('visibilitychange',()=>{clear();gain()},opts)
  signal.addEventListener('abort',()=>{void ctx?.close()})
  function update(overview:boolean,scene:SceneId){
    if(!mix||muted||document.hidden)return
    if(resets!==sim.resets){clear();resets=sim.resets}
    if(revision!==sim.revision){approaching.clear();revision=sim.revision}
    const camera=editor.camera
    mix.scene(scene)
    mix.form(editor.grabbed<0?editor.preview?.mass??0:0,sim.scaleFactor)
    // Stage impact inserts a pair at once. Keep that setup silent so the
    // actual collision is the first cue.
    if(sim.nextId!==nextId){
      const body=sim.bodies.find(b=>b.id===sim.nextId-1)
      if(body&&sim.nextId===nextId+1)mix.create(body.mass)
      nextId=sim.nextId
    }
    const latest=sim.impacts.at(-1)
    if(nova!==sim.outbursts.at(-1)){
      nova=sim.outbursts.at(-1)
      if(nova&&sim.seconds-nova.time<.25)
        mix.hit({kind:'supernova',energy:nova.ejected},position.fromArray(nova.position).project(camera).x)
    }
    if(latest!==previous){
      for(let i=sim.impacts.length-1;i>=0&&sim.impacts[i]!==previous;i--){
        const hit=sim.impacts[i]
        if(sim.seconds-hit.time<.25)mix.hit(hit,position.fromArray(hit.contact).project(camera).x)
      }
      previous=latest
    }
    if(!overview||sim.paused||sim.scaling||editor.active){approaching.clear();return}
    for(const b of sim.bodies){
      if(b.star||b.hole)continue
      position.fromArray(b.position).sub(camera.position)
      const radial=position.dot(velocity.fromArray(b.velocity))
      const before=approaching.get(b.id)
      approaching.set(b.id,radial)
      if(before===undefined||before>=0||radial<0||sim.seconds<passAt||velocity.lengthSq()<1)continue
      const ndc=position.fromArray(b.position).project(camera)
      if(Math.abs(ndc.x)<1.1&&Math.abs(ndc.y)<1.1&&ndc.z<1){
        mix.pass(ndc.x,Math.sign(velocity.transformDirection(camera.matrixWorldInverse).x))
        passAt=sim.seconds+.45
      }
    }
  }
  return {update,capture:()=>muted?undefined:mix?.capture()}
}
