import { expect, test } from 'vitest'
import { Simulation, type Body } from '../../src/core/simulation'
import { sceneSeed } from '../../src/core/seed'

const fixture:Body={id:1, mass:1, radius:.1, position:[1,-3,0], velocity:[3,2,-1]}

function run(hz:number,commands=false){
  const sim=new Simulation(28,[fixture])
  sim.frame(0)
  for(let i=1;i<=hz*4;i++){
    // At the one-second tick boundary, the last velocity wins.
    if(commands && i===hz+1){
      sim.enqueue({type:'velocity',id:1,value:[-10,12,100]})
      sim.enqueue({type:'velocity',id:1,value:[1,0,2]})
    }
    sim.frame(i*1000/hz)
  }
  return sim
}

test.each([30,60,144])('constant velocity and ordered commands at %i Hz',hz=>{
  for(const changed of [false,true]){
    const sim=run(hz,changed)
    expect(sim.tick).toBe(480)
    expect(sim.seconds).toBeCloseTo(4,10)
    const expected=changed?[7,-1,5]:[13,5,-4]
    expected.forEach((x,i)=>expect(sim.bodies[0].position[i]).toBeCloseTo(x,8))
  }
})

test('suspension preserves fractional time, hitches are bounded and pauses drop wall time',()=>{
  const sim=new Simulation(1,[fixture])
  sim.frame(0)
  sim.frame(11)
  expect(sim.tick).toBe(1)
  const before=sim.seconds
  sim.suspend()
  sim.frame(90_000)
  expect(sim.seconds).toBe(before)
  sim.frame(90_200)
  expect(sim.tick).toBe(9)
  sim.frame(91_200)
  expect(sim.tick).toBe(9)
  sim.enqueue({type:'toggle'})
  sim.frame(91_230)
  const paused=sim.seconds
  sim.enqueue({type:'speed',step:1})
  sim.frame(100_000)
  expect(sim.speed).toBe(2)
  expect(sim.seconds).toBe(paused)
  sim.enqueue({type:'toggle'})
  sim.frame(120_000)
  expect(sim.seconds).toBe(paused)
  sim.frame(120_025)
  expect(sim.seconds).toBeCloseTo(paused+.05)
})

test('reset restores the initial body, time, seed and speed while clearing stale inputs',()=>{
  const sim=run(60,true)
  sim.enqueue({type:'pause',value:true})
  sim.enqueue({type:'speed',step:-1})
  sim.enqueue({type:'reset'})
  sim.enqueue({type:'velocity',id:1,value:[9,9,9]})
  sim.frame(4100)
  expect(sim.bodies).toEqual([fixture])
  expect(sim.seed).toBe(28)
  expect(sim.tick).toBe(0)
  expect(sim.seconds).toBe(0)
  expect(sim.paused).toBe(true)
  expect(sim.speed).toBe(1)
  sim.enqueue({type:'toggle'})
  sim.frame(4500)
  for(let i=1;i<=240;i++) sim.frame(4500+i*1000/60)
  expect(sim.bodies).toEqual(run(60).bodies)
})

test('speed steps clamp at both ends and change time without scaling the integration step',()=>{
  const sim=new Simulation(55)
  sim.frame(0)
  for(const [i,step] of ([-1,-1,-1,1,1,1,1] as const).entries()){
    const previous=sim.tick
    sim.enqueue({type:'speed',step})
    sim.frame((i+1)*1000/30)
    expect(sim.tick-previous).toEqual([2,1,1,2,4,8,8][i])
  }
  expect(sceneSeed('?seed=0')).toBe(0)
  expect(sceneSeed('?seed=4294967295')).toBe(4294967295)
})
