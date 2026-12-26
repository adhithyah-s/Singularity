import { speeds, type Command, type Simulation } from '../core/simulation'

export function attachClock(sim:Simulation,request:()=>void,signal:AbortSignal){
  const panel=document.querySelector<HTMLElement>('#clock')!
  const toggle=panel.querySelector<HTMLButtonElement>('#orbits')!
  const slower=panel.querySelector<HTMLButtonElement>('#slower')!
  const faster=panel.querySelector<HTMLButtonElement>('#faster')!
  const reset=panel.querySelector<HTMLButtonElement>('#restart')!
  const time=panel.querySelector('time')!
  const speed=panel.querySelector<HTMLElement>('#speed')!
  function send(cmd:Command){
    sim.enqueue(cmd)
    request()
  }
  const commands=new Map<string,Command>([
    [' ',{type:'toggle'}],['[',{type:'speed',step:-1}],
    [']',{type:'speed',step:1}],['r',{type:'reset'}]
  ])
  for(const [button,key] of [[toggle,' '],[reset,'r'],[slower,'['],[faster,']']] as const){
    button.addEventListener('click',()=>send(commands.get(key)!),{signal})
  }
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.defaultPrevented||document.querySelector('dialog[open]')) return
    if(event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]')) return
    // Keep native Space activation for keyboard-focused controls.
    if(event.key===' ' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
    const command=commands.get(event.key.toLowerCase())
    if(!command) return
    event.preventDefault()
    if(!event.repeat) send(command)
  },{signal})
  let lastTenth=-1, lastPause:boolean|undefined, lastSpeed=0
  panel.hidden=false
  return ()=>{
    if(lastPause!==sim.paused){
      lastPause=sim.paused
      panel.dataset.paused=String(lastPause)
      const label=sim.paused?'Resume orbits and solar activity':'Pause orbits and solar activity'
      toggle.setAttribute('aria-label',label)
      toggle.title=label+' (Space)'
      toggle.querySelector('path')!.setAttribute('d',sim.paused?'M8 5l11 7-11 7Z':'M9 6v12m6-12v12')
    }
    if(lastSpeed!==sim.speed){
      lastSpeed=sim.speed
      speed.textContent=sim.speed+'×'
      slower.disabled=sim.speed===speeds[0]
      faster.disabled=sim.speed===speeds[speeds.length-1]
    }
    const tenth=Math.floor(sim.seconds*10)
    if(lastTenth!==tenth){
      lastTenth=tenth
      const minutes=String(Math.floor(tenth/600)).padStart(2,'0')
      const seconds=String(Math.floor(tenth/10)%60).padStart(2,'0')
      time.textContent=minutes+':'+seconds+'.'+(tenth%10)
      time.dateTime='PT'+tenth/10+'S'
    }
  }
}
