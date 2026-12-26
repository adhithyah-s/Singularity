import { expect,test } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { SystemScale } from '../../src/simulation/scale'
import { contactRadius } from '../../src/simulation/gravity'

test('scaling about a fixed pivot doubles separations, preserves drift and changes relative speeds',()=>{
  const bodies=firstLightBodies()
  for(const b of bodies)b.velocity[0]+=3
  const before=structuredClone(bodies)
  const scale=new SystemScale(bodies,[],[2,1,4])
  scale.apply(.75)
  scale.apply(2)
  expect(bodies[1].position[0]).toBeCloseTo(2*before[1].position[0]-2)
  expect(bodies[1].velocity[0]).toBeCloseTo(3+(before[1].velocity[0]-3)/Math.sqrt(2),10)
  for(let k=0;k<3;k++){
    expect(bodies[2].position[k]-bodies[1].position[k]).toBeCloseTo(2*(before[2].position[k]-before[1].position[k]))
    const momentum=(list:typeof bodies)=>list.reduce((v,b)=>v+b.mass*b.velocity[k],0)
    expect(momentum(bodies)).toBeCloseTo(momentum(before),10)
  }
  scale.apply(50)
  expect(scale.factor).toBe(3)
  scale.apply(1)
  expect(bodies).toEqual(before)
})

test('compression stops outside contact, freezes time, rolls back or commits and retains pause state',()=>{
  const bodies=firstLightBodies().slice(0,2)
  bodies[0].position=[0,0,0]
  bodies[1].position=[2,0,0]
  const sim=new Simulation(42,bodies)
  const frame=(t:number)=>sim.frame(t)
  frame(0)
  sim.enqueue({type:'scale',pivot:[0,0,0],factor:.1})
  frame(20)
  expect(sim.bodies[1].position[0]).toBeGreaterThan(contactRadius(bodies[0],bodies[1]))
  expect(sim.scaleFactor).toBeGreaterThan(.9)
  frame(40)
  expect(sim.tick).toBe(0)
  sim.enqueue({type:'endScale',cancel:true})
  frame(50)
  expect(sim.bodies).toEqual(bodies)
  frame(100)
  expect(sim.tick).toBe(6)
  sim.enqueue({type:'pause',value:true})
  sim.enqueue({type:'scale',pivot:[0,0,0],factor:2})
  sim.enqueue({type:'endScale',cancel:false})
  frame(120)
  expect(sim.paths.historyStart(1)).toBe(6)
  expect(sim.bodies[1].position[0]).toBeGreaterThan(3)
  expect(sim.paused).toBe(true)
  expect(sim.scaling).toBe(false)
})
