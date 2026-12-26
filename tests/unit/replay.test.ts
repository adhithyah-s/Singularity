import { expect,test } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { recording,validateReplay } from '../../src/core/replay'
import { scenes,type SceneId } from '../../src/simulation/scenes'
import { newPlanet } from '../../src/simulation/placement'
import { dustSeeds,balancedCount } from '../../src/simulation/dust'

function start(scene:SceneId){
  const config=scenes[scene]
  const sim=new Simulation(config.seed)
  sim.load(config.seed,config.bodies(),false)
  sim.frame(0)
  return sim
}

test('a lower quality cap stops new bodies without dropping existing or recorded bodies',()=>{
  const sim=start('first-light')
  sim.bodyLimit=96
  const create=(i:number)=>sim.enqueue({type:'create',body:newPlanet(sim.bodies[0],i,[20+i*2,0,0],200)})
  for(let i=sim.nextId;i<50;i++)create(i)
  sim.frame(10)
  expect(sim.bodies).toHaveLength(50)
  sim.bodyLimit=24
  create(sim.nextId)
  sim.frame(20)
  expect(sim.bodies).toHaveLength(50)
  expect(sim.canStage()).toBe(false)
  const tape=validateReplay(JSON.stringify(recording(sim,'first-light',42)))
  const other=start('first-light')
  other.bodyLimit=24
  other.play(tape)
  for(let i=1;i<8&&other.replaying;i++)other.frame(i*10)
  expect(other.bodies).toEqual(sim.bodies)
})

test('seeded tracer disks are reproducible and never modify either nucleus',()=>{
  const sim=start('galaxy')
  const before=structuredClone(sim.bodies)
  const a=dustSeeds(42,sim.bodies,true),b=dustSeeds(42,sim.bodies,true)
  expect(a.positions.length).toBe(balancedCount*4)
  expect(a.positions.every((n,i)=>n===b.positions[i])).toBe(true)
  expect(a.velocities.every(Number.isFinite)).toBe(true)
  expect(a.positions[0]).not.toBe(dustSeeds(11,sim.bodies,true).positions[0])
  expect(sim.bodies).toEqual(before)
})

test('resolved actions and every collision replay to the same tick at different display rates',()=>{
  const scene='first-light'
  const sim=start(scene)
  const body=newPlanet(sim.bodies[0],sim.nextId,[18,1,5],320)
  sim.enqueue({type:'create',body})
  sim.frame(15)
  sim.enqueue({type:'hold',id:body.id})
  sim.frame(35)
  body.position=[19,3,5]
  sim.enqueue({type:'release',body})
  sim.frame(60)
  for(const factor of [1.04,1.1,1.2])sim.enqueue({type:'scale',pivot:[0,0,0],factor})
  sim.enqueue({type:'endScale',cancel:false})
  sim.enqueue({type:'stage'})
  for(let i=4;i<=200;i++)sim.frame(i*1000/60)
  const tape=validateReplay(JSON.stringify(recording(sim,scene,42)))
  expect(tape.events.some(e=>e.kind==='shatter')).toBe(true)
  expect(tape.commands.filter(e=>e.action.type==='scale')).toHaveLength(1)
  for(const rate of [30,60,144]){
    const other=start(scene)
    other.play(tape)
    for(let i=1;i<rate*5&&other.replaying;i++)other.frame(i*1000/rate)
    expect(other.paused).toBe(true)
    expect(other.tick).toBe(sim.tick)
    expect(other.events).toEqual(sim.events)
    expect(other.bodies).toEqual(sim.bodies)
    expect(other.commands).toEqual(sim.commands)
  }
})

test('all presets round trip including stellar and horizon contacts',()=>{
  for(const id of Object.keys(scenes) as SceneId[]){
    const sim=start(id)
    for(let i=1;i<=540;i++)sim.frame(i*1000/60)
    const run=recording(sim,id,17)
    expect(validateReplay(JSON.stringify(run))).toEqual(run)
    if(id==='binary-dawn'||id==='event-horizon')expect(run.events.length).toBeGreaterThan(0)
  }
})

test('imports reject extra fields, invalid values and forged or incomplete timelines',()=>{
  const sim=start('first-light')
  sim.enqueue({type:'stage'})
  sim.frame(20)
  const run=recording(sim,'first-light',42)
  for(const invalid of [{version:2},{landmarks:[]},{commands:[{tick:1,action:{type:'reset'}}]},
    {commands:[]},{seed:-1},{events:[{}]},{scene:'__proto__'},{snapshot:{tick:-1,bodies:[]}}]){
    expect(()=>validateReplay(JSON.stringify({...run,...invalid}))).toThrow()
  }
  run.snapshot.bodies[0].position[0]+=1
  expect(()=>validateReplay(JSON.stringify(run))).toThrow()
})
