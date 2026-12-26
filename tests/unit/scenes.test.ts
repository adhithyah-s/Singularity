import { expect,test } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { scenes,sceneId } from '../../src/simulation/scenes'

test('every scene clears held, scaled, queued and historical state twice',()=>{
  const sim=new Simulation(1)
  for(let round=0;round<2;round++)for(const scene of Object.values(scenes)){
    const original=scene.bodies()
    sim.enqueue({type:'stage'})
    sim.enqueue({type:'toggle'})
    sim.load(scene.seed,original,false)
    expect(sim.bodies).toEqual(scene.bodies())
    expect(sim.seed).toBe(scene.seed)
    expect(sim.paused).toBe(false)
    expect(sim.scaling).toBe(false)
    expect(sim.impacts).toHaveLength(0)
    expect(sim.debris.rocks).toHaveLength(0)
    expect(sim.nextId).toBeGreaterThanOrEqual(4)
    for(let i=0;i<=180;i++)sim.frame(i*1000/60)
    sim.enqueue({type:'scale',pivot:[0,0,0],factor:1.35})
    sim.frame(3100)
    sim.enqueue({type:'reset'})
    sim.enqueue({type:'stage'})
    sim.frame(3200)
    expect(sim.bodies).toEqual(original)
    expect(sim.tick).toBe(0)
    expect(sim.speed).toBe(1)
    expect(sim.sample()).toEqual(original)
    expect(sim.scaling).toBe(false)
    sim.enqueue({type:'hold',id:sim.bodies[0]?.id??0})
    sim.frame(3400)
  }
  expect(sceneId('__proto__')).toBe('first-light')
})

test('binary and horizon presets produce repeatable contacts under live gravity',()=>{
  for(const [scene,kind] of [[scenes['binary-dawn'],'merge'],[scenes['event-horizon'],'capture']] as const){
    const sim=new Simulation(scene.seed,scene.bodies())
    function firstContact(hz:number){
      for(let i=0;i<18*hz&&!sim.impacts.length;i++)sim.frame(i*1000/hz)
      expect(sim.impacts[0]?.kind).toBe(kind)
      expect(sim.bodies).toHaveLength(1)
      expect(sim.impacts[0].time).toBeGreaterThan(1)
      return sim.impacts[0]
    }
    const first=firstContact(30)
    sim.enqueue({type:'reset'})
    sim.frame(0)
    expect(firstContact(120)).toEqual(first)
  }
})
