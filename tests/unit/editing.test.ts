import { test,expect } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { displayRadius,maxBodies,newPlanet,placementError } from '../../src/simulation/placement'
import { launch,Sweep,speedLimit } from '../../src/simulation/throw'
import { circularSpeed,leapfrog } from '../../src/simulation/gravity'

test('growth stops at 1.5 seconds and invalid, duplicate and overlapping placements are rejected',()=>{
  const sim=new Simulation(2,firstLightBodies(),true)
  const planet=newPlanet(sim.bodies[0],4,[12,2,0],1500)
  expect(planet).toEqual(newPlanet(sim.bodies[0],4,[12,2,0],6000))
  expect(planet.mass).toBeGreaterThan(newPlanet(sim.bodies[0],4,[12,2,0],200).mass)
  expect(displayRadius(planet)).toBeGreaterThan(planet.radius)
  for(const body of [{...planet,position:sim.bodies[0].position},{...planet,mass:NaN},planet,planet]){
    sim.enqueue({type:'create',body})
  }
  sim.frame(0)
  expect(sim.bodies).toHaveLength(5)
  expect(placementError(sim.bodies,{...planet,id:5})).toMatch(/too close/i)
  expect(sim.sample()[4]).toEqual(planet)
  sim.paths.refresh()
  sim.enqueue({type:'reset'})
  sim.frame(10)
  expect(sim.sample()).toEqual(firstLightBodies())
})

test('the balanced limit counts the star, and reset recycles all added slots',()=>{
  const sim=new Simulation(2,firstLightBodies())
  for(let i=4;i<=maxBodies;i++){
    sim.enqueue({type:'create',body:newPlanet(sim.bodies[0],i,[2*i,3,0],500)})
  }
  sim.frame(0)
  expect(sim.bodies).toHaveLength(maxBodies)
  sim.frame(33)
  expect(sim.sample()).toHaveLength(maxBodies)
  sim.enqueue({type:'reset'})
  sim.frame(34)
  expect(sim.bodies).toHaveLength(4)
})

test('a provisional planet has a valid forecast before birth and no inherited history after placement',()=>{
  const sim=new Simulation(3,firstLightBodies())
  sim.frame(0)
  sim.frame(25)
  const draft=newPlanet(sim.bodies[0],4,[11,1,-2],900)
  sim.paths.refresh(draft)
  const p=new Float64Array(3)
  sim.paths.point(4,sim.tick-1e-12,p,0)
  expect(Array.from(p)).toEqual(draft.position)
  sim.paths.point(4,sim.tick+480,p,0)
  sim.enqueue({type:'create',body:draft})
  sim.frame(25)
  expect(sim.paths.start(4)).toBe(3)
  for(let i=1;i<=240;i++) sim.frame(25+1000*i/60)
  expect(sim.bodies[4].position).toEqual(Array.from(p))
})

test('a held world exerts no gravity, stays still, and cancels without a throw',()=>{
  const sim=new Simulation(1,firstLightBodies())
  const saved=structuredClone(sim.bodies[2])
  const others=firstLightBodies().filter(b=>b.id!==2)
  sim.enqueue({type:'hold',id:2})
  sim.frame(0)
  sim.frame(50)
  for(let i=0;i<6;i++) leapfrog(others,1/120)
  expect(sim.bodies.filter(b=>b.id!==2)).toEqual(others)
  expect(sim.bodies[2]).toEqual(saved)
  sim.enqueue({type:'cancel'})
  sim.frame(50)
  expect(sim.bodies[2]).toEqual(saved)
  sim.frame(70)
  expect(sim.bodies[2]).not.toEqual(saved)
})

test('release restarts only the moved trail and invalid release restores the body',()=>{
  const sim=new Simulation(43,firstLightBodies())
  sim.frame(0)
  sim.frame(50)
  const body=structuredClone(sim.bodies[1])
  sim.enqueue({type:'hold',id:1})
  sim.enqueue({type:'release',body:{...body,position:[0,0,0]}})
  sim.frame(50)
  expect(sim.bodies[1]).toEqual(body)
  body.position=[-14,1,2]
  body.velocity=[4,1,0]
  sim.enqueue({type:'hold',id:1})
  sim.enqueue({type:'release',body})
  sim.frame(50)
  expect(sim.bodies[1]).toEqual(body)
  expect(sim.paths.start(1)).toBe(6)
  expect(sim.paths.start(2)).toBe(0)
})

test('assist supplies a circular tangent on slow releases, including polar positions',()=>{
  const [star,b]=firstLightBodies()
  star.velocity=[.14,-.2,.3]
  star.position=[0,0,0]
  b.position=[0,10,0]
  expect(launch(star,b,[0,0,0],true)).toBe(true)
  const v=b.velocity.map((x,k)=>x-star.velocity[k])
  expect(v[1]).toBe(0)
  expect(Math.hypot(...v)).toBeCloseTo(circularSpeed(star.mass+b.mass,10),12)
  expect(launch(star,b,[0,0,0],false)).toBe(false)
  expect(b.velocity).toEqual([0,0,0])
  expect(launch(star,b,[4,-2,1],true)).toBe(false)
  expect(b.velocity).toEqual([4,-2,1])
})

test('sweep velocity is consistent across pointer rates, capped and stale-safe',()=>{
  for(const step of [5,10,20,40]){
    const sweep=new Sweep()
    for(let t=0;t<=200;t+=step) sweep.add([.02*t,0,0],t)
    expect(sweep.velocity(200)[0]).toBeCloseTo(3.2,10)
    sweep.add([40,0,0],210)
    expect(sweep.velocity(210)[0]).toBeCloseTo(speedLimit,10)
    expect(sweep.velocity(350)).toEqual([0,0,0])
  }
})
