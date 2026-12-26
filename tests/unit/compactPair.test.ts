import {test,expect} from 'vitest'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {compactPair} from '../../src/simulation/compactPair'
import {type Body} from '../../src/simulation/gravity'

function separation([a,b]:Body[]){
  return Math.hypot(...a.position.map((v,k)=>v-b.position[k]))
}

test('neutron binary stays bound for a minute with no forced decay',()=>{
  const sim=new Simulation(426,compactPair())
  for(let i=0;i<=1800;i++)sim.frame(i*1000/30)
  expect(sim.bodies).toHaveLength(2)
  expect(separation(sim.bodies)).toBeCloseTo(5.6,3)
  expect(validateReplay(JSON.stringify(recording(sim,'neutron-binary',426))).events).toHaveLength(0)
})

test('the inspiral forecasts one compact merger and preserves momentum at every display rate',()=>{
  const sim=new Simulation(437,compactPair(true))
  let first=0
  for(const hz of [30,60,144]){
    sim.enqueue({type:'reset'})
    sim.frame(0)
    for(let i=1;i<=hz;i++)sim.frame(i*1000/hz)
    expect(separation(sim.bodies)).toBeLessThan(3.4)
    sim.paths.refresh()
    const predicted=sim.paths.impactTick(1)/120
    for(let i=hz+1;i<=hz*6;i++)sim.frame(i*1000/hz)
    expect(sim.impacts).toHaveLength(1)
    const hit=sim.impacts[0]
    expect(hit).toMatchObject({kind:'merge',kilonova:true,survivor:4,absorbed:5})
    expect(hit.time).toBeCloseTo(predicted,8)
    expect(hit.time).toBeGreaterThan(3)
    expect(hit.time).toBeLessThan(5)
    if(first)expect(hit.time).toBe(first)
    first=hit.time
    expect(sim.bodies).toHaveLength(1)
    const star=sim.bodies[0]
    expect(star.mass).toBe(72)
    expect(Math.hypot(...star.velocity)).toBeLessThan(1e-10)
    expect(validateReplay(JSON.stringify(recording(sim,'kilonova',437))).events).toHaveLength(1)
  }
})

test('separating the neutron stars above escape speed prevents a scripted burst',()=>{
  const sim=new Simulation(437,compactPair(true))
  sim.enqueue({type:'velocity',id:4,value:[15,0,0]})
  for(let i=0;i<=180;i++)sim.frame(i*1000/30)
  expect(separation(sim.bodies)).toBeGreaterThan(40)
  expect(sim.impacts).toHaveLength(0)
  expect(validateReplay(JSON.stringify(recording(sim,'kilonova',437))).events).toHaveLength(0)
})
