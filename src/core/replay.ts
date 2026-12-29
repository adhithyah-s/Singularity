import { Simulation,ticksPerSecond,type Timeline,type Body } from './simulation'
import { scenes,type SceneId } from '../simulation/scenes'
import { replayLimit } from '../simulation/placement'

export type Recording=Timeline&{
  format:'singularity'
  version:1
  sceneVersion:1
  scene:SceneId
  seed:number
  skySeed:number
  initial:Body[]
}

export const maxBytes=4*1024*1024
const maxTicks=3600*ticksPerSecond

export function recording(sim:Simulation,scene:SceneId,skySeed:number):Recording{
  if(sim.editing)throw Error('Finish the active edit first.')
  if(sim.tick>maxTicks||sim.commands.length>20000)throw Error('This run exceeds the one-hour or 20,000 action limit.')
  return structuredClone({format:'singularity',version:1,sceneVersion:1,scene,seed:sim.seed,skySeed,
    initial:scenes[scene].bodies(),commands:sim.commands,events:sim.events,
    snapshot:{tick:sim.tick,bodies:sim.bodies}})
}

function valid(ok:unknown):asserts ok{
  if(!ok)throw Error('Invalid or unsupported SINGULARITY replay.')
}
const integer=(n:number,max=0xffffffff)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const scalar=(n:number)=>Number.isFinite(n)&&Math.abs(n)<1e8
const vector=(v:number[])=>Array.isArray(v)&&v.length===3&&v.every(scalar)
function keys(value:object,names:string){
  const fields=names.split(' ')
  valid(value&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k)))
}
function checkBody(b:Body){
  keys(b,'id position velocity mass radius'+(b.star?' star':b.hole?' hole':' surfaceRadius')+(b.neutron?' neutron':'')+(b.inspiral?' inspiral':''))
  valid(!b.inspiral||(b.inspiral===true&&b.neutron===true))
  valid(!b.neutron||(b.neutron===true&&b.star===true))
  valid(integer(b.id)&&vector(b.position)&&vector(b.velocity)&&scalar(b.mass)&&b.mass>0&&
    scalar(b.radius)&&b.radius>0)
  valid(b.star===true||b.hole===true||(!b.star&&!b.hole&&scalar(b.surfaceRadius!)&&b.surfaceRadius!>0))
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

// Validate in a detached simulation before replacing the visible scene.
// Only recognized world-space actions can reach the integrator.
export function validateReplay(text:string):Recording{
  valid(text.length<=maxBytes)
  const tape:Recording=JSON.parse(text)
  keys(tape,'format version sceneVersion scene seed skySeed initial commands events snapshot')
  valid(tape.format==='singularity'&&tape.version===1&&tape.sceneVersion===1&&
    typeof tape.scene==='string'&&Object.hasOwn(scenes,tape.scene)&&integer(tape.seed)&&integer(tape.skySeed))
  const initial=scenes[tape.scene].bodies()
  valid(same(tape.initial,initial))
  const end=tape.snapshot
  keys(end,'tick bodies')
  valid(integer(end.tick,maxTicks)&&Array.isArray(end.bodies)&&end.bodies.length<=replayLimit)
  end.bodies.forEach(checkBody)
  valid(Array.isArray(tape.commands)&&tape.commands.length<=20000&&Array.isArray(tape.events))
  let prior=0,held=false,scaling=false
  for(const entry of tape.commands){
    keys(entry,'tick action')
    const a=entry.action
    valid(integer(entry.tick,end.tick)&&entry.tick>=prior&&a)
    if(scaling)valid(entry.tick===prior&&a.type==='endScale')
    prior=entry.tick
    switch(a.type){
      case 'create':case 'release':
        keys(a,a.balance===true?'type body balance':'type body')
        checkBody(a.body)
        if(a.balance)valid(a.body.star)
        if(a.type==='create')valid(!a.body.neutron)
        if(a.type==='release'){valid(held);held=false}
        break
      case 'supernova':
        keys(a,'type id')
        valid(!held&&integer(a.id))
        break
      case 'hold':
        keys(a,'type id')
        valid(!held&&integer(a.id))
        held=true
        break
      case 'cancel':case 'removeHole':
        keys(a,'type')
        if(a.type==='cancel'){valid(held);held=false}
        break
      case 'scale':
        keys(a,'type pivot factor')
        valid(!held&&vector(a.pivot)&&scalar(a.factor)&&a.factor>=.5&&a.factor<=3)
        scaling=true
        break
      case 'endScale':
        keys(a,'type cancel')
        valid(scaling&&typeof a.cancel==='boolean')
        scaling=false
        break
      case 'velocity':
        keys(a,'type id value')
        valid(integer(a.id)&&vector(a.value))
        break
      default:valid(false)
    }
  }
  valid(!held&&!scaling)
  const test=new Simulation(tape.seed)
  test.load(tape.seed,initial,false)
  test.checkReplay(tape)
  valid(!test.editing&&same(test.commands,tape.commands)&&same(test.events,tape.events)&&
    test.bodies.length===end.bodies.length)
  test.bodies.forEach((b,i)=>{
    const saved=end.bodies[i]
    valid(b.id===saved.id&&b.mass===saved.mass&&b.radius===saved.radius&&b.neutron===saved.neutron&&b.inspiral===saved.inspiral&&
      b.surfaceRadius===saved.surfaceRadius&&b.star===saved.star&&b.hole===saved.hole)
    for(const k of ['position','velocity'] as const)
      valid(b[k].every((n,j)=>Math.abs(n-saved[k][j])<=.0001))
  })
  return tape
}
