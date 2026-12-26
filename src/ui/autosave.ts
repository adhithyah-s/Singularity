import { maxBytes, recording } from '../core/replay'
import type { Simulation } from '../core/simulation'
import type { SceneId } from '../simulation/scenes'

const key='singularity.autosave.v1'
export function hasEdits(sim:Simulation){
  return sim.commands.some(({action})=>!['hold','cancel','scale'].includes(action.type)&&
    !(action.type==='endScale'&&action.cancel))
}

export function autosave(sim:Simulation,scene:()=>SceneId,restore:(text:string)=>void,signal:AbortSignal){
  const button=document.querySelector<HTMLButtonElement>('#restoreRun')!
  const reminder=document.getElementById('recovery')!
  const status=document.getElementById('autosaveStatus')!
  const unavailable='Autosave unavailable. Use Save this universe to keep a copy.'
  const opts={signal}
  function read(){
    try{return localStorage.getItem(key)}
    catch{status.textContent=unavailable;return null}
  }
  button.hidden=!read()
  reminder.hidden=button.hidden||!!location.hash||location.search.includes('check=hands')
  function dismiss(){if(!reminder.hidden)reminder.hidden=true}
  const timer=window.setTimeout(dismiss,12000)
  signal.addEventListener('abort',()=>clearTimeout(timer))
  document.getElementById('dismissRecovery')!.addEventListener('click',dismiss,opts)
  document.getElementById('recoverNow')!.addEventListener('click',()=>{
    dismiss()
    document.getElementById('settings')!.click()
    document.getElementById('showFiles')!.click()
    button.click()
  },opts)
  button.addEventListener('click',()=>{
    const saved=read()
    if(saved)restore(saved)
    else {button.hidden=true;status.textContent='No local save found.'}
  },opts)
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null){
      button.hidden=!event.newValue
      if(button.hidden)dismiss()
      // Another tab owns the latest save until this tab makes a new edit.
      dirty=false
    }
  },opts)

  let resets=sim.resets,count=0,savedTick=-1,lastWrite=0,dirty=false,paused=sim.paused
  function flush(){
    if(!dirty||sim.resets!==resets||sim.editing||sim.replaying||savedTick===sim.tick)return
    lastWrite=performance.now()
    try{
      const text=JSON.stringify(recording(sim,scene(),sim.skySeed))
      if(text.length>maxBytes)throw Error('Oversize replay')
      localStorage.setItem(key,text)
      button.hidden=false
      savedTick=sim.tick
      status.textContent='Last system saved on this device.'
    }catch{
      dirty=false
      status.textContent=unavailable
    }
  }
  // Pausing already persisted the exact committed tick. Only a running clock
  // can have new motion to capture during navigation.
  function leave(){if(!sim.paused)flush()}
  window.addEventListener('pagehide',leave,opts)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()},opts)
  let wasReplaying=false
  return (demo:boolean,loaded=false)=>{
    if(sim.resets!==resets){
      resets=sim.resets
      count=0
      dirty=false
    }
    const changed=count!==sim.commands.length
    const justPaused=!paused&&sim.paused
    paused=sim.paused
    count=sim.commands.length
    const importing=loaded||sim.replaying||wasReplaying
    wasReplaying=sim.replaying
    if(demo||importing){dirty=false;dismiss();return}
    if(sim.editing)return
    if(changed&&hasEdits(sim)){
      dismiss()
      dirty=true
      savedTick=-1
      // Keep repeated edits in the same tick, including while paused.
      flush()
    }else if(dirty&&(justPaused||performance.now()-lastWrite>=10000))flush()
  }
}
