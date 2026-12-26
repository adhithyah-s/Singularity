import { type Simulation, ticksPerSecond } from '../core/simulation'
import type { Body } from '../simulation/gravity'
import { dominantStar, bodyName } from '../simulation/placement'
import type { PlanetEditor } from '../render/editor'

export type Activity='learn'|'challenge'

// Instantaneous two-body estimate in simulation units (G = 1).
export function orbitPeriod(body:Body,host:Body){
  if(!host.mass||host.hole)return
  const r=Math.hypot(...body.position.map((x,i)=>x-host.position[i]))
  const v=Math.hypot(...body.velocity.map((x,i)=>x-host.velocity[i]))
  const mu=body.mass+host.mass
  const inverseAxis=2/r-v*v/mu
  if(inverseAxis>0)return 2*Math.PI/Math.sqrt(mu*inverseAxis**3)
}

export function activities(sim:Simulation,editor:PlanetEditor,choose:(star:boolean,hole?:boolean)=>void,signal:AbortSignal){
  const panel=document.querySelector<HTMLElement>('#lesson')!
  const title=panel.querySelector('strong')!
  const hint=panel.querySelector('span')!
  const exit=panel.querySelector('button')!
  const readouts=document.querySelector<HTMLInputElement>('#readouts')!
  const stats=document.querySelector<HTMLElement>('#bodyStats')!
  let mode:Activity|undefined,stage=0,reset=0,lastCommand=0
  let since=0,participants='',lastUpdate=-Infinity
  let previousBody=-1
  function show(name:string,message:string){
    if(title.textContent!==name)title.textContent=name
    if(hint.textContent!==message)hint.textContent=message
  }
  function stop(){
    mode=undefined
    panel.hidden=true
  }
  exit.addEventListener('click',()=>{stop();choose(false)},{signal})
  function start(activity:Activity){
    mode=activity
    reset=sim.resets
    stage=lastCommand=0
    participants=''
    panel.hidden=false
    exit.textContent='End'
    choose(true)
    show(activity==='learn'?'1 / 4 · Create a star':'Three planets · 60 seconds','Hold near the center until a star forms, then release.')
  }
  function complete(message:string){
    mode=undefined
    exit.textContent='Done'
    show('Complete',message)
  }
  function lesson(){
    while(lastCommand<sim.commands.length){
      const action=sim.commands[lastCommand++].action
      if(action.type!=='create'&&action.type!=='release')continue
      const body=action.body
      if(stage===0&&body.star){
        stage=1
        choose(false)
        show('2 / 4 · Add a planet','Hold away from the star and release gently to orbit.')
      }else if(stage===1&&!body.hole&&!body.star){
        stage=2
        show('3 / 4 · Throw a planet','Grab a planet or grow another one. Sweep sideways and release while moving.')
      }else if(stage===2&&!body.hole&&!body.star&&editor.lastThrow===body.id){
        stage=3
        choose(false,true)
        show('4 / 4 · Make a black hole','Hold empty space until the orange ring closes.')
      }else if(stage===3&&body.hole){
        complete('Watch the paths bend toward the black hole.')
      }
    }
  }
  function challenge(){
    if(!stage&&sim.bodies.some(b=>b.star)){choose(false);stage=1}
    if(!stage)return
    const bound=sim.bodies.filter(b=>!b.star&&!b.hole&&orbitPeriod(b,dominantStar(sim.bodies,b))!==undefined)
    const members=bound.slice(0,3).map(b=>b.id).join(',')
    if(bound.length<3||sim.editing||participants!==members||lastCommand!==sim.commands.length){
      participants=members
      since=sim.tick
      lastCommand=sim.commands.length
    }
    const seconds=Math.floor((sim.tick-since)/ticksPerSecond)
    if(seconds>=60){complete('Three planets stayed bound for 60 simulation seconds.');return}
    const message=bound.length<3?'Place three planets at different distances. Release each gently.':
      sim.paused?'Resume time to continue.':'Keep the same three planets bound without editing.'
    show(Math.min(3,bound.length)+' / 3 planets · '+seconds+' / 60 s',message)
  }
  function update(time:number,body?:Body){
    if(reset!==sim.resets&&!panel.hidden)stop()
    if(mode==='learn')lesson()
    if(mode==='challenge')challenge()
    const hideStats=!readouts.checked||!body||!panel.hidden
    if(stats.hidden!==hideStats)stats.hidden=hideStats
    if(stats.hidden||!body)return
    if(body.id===previousBody&&!sim.paused&&time-lastUpdate<200)return
    previousBody=body.id
    lastUpdate=time
    const period=orbitPeriod(body,dominantStar(sim.bodies,body))
    stats.textContent=bodyName(body.id,body.star,body.hole)+' · Mass '+body.mass.toPrecision(3)+
      ' · '+Math.hypot(...body.velocity).toFixed(2)+' u/s · Period '+(period?'≈ '+period.toFixed(1)+' s':'—')
  }
  return {start,stop,update}
}
