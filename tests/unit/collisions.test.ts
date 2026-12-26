import { expect,test } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { collisionStep,type Impact } from '../../src/simulation/collisions'
import { Debris,rockLimit,rocksPerImpact } from '../../src/simulation/debris'
import type { Body } from '../../src/simulation/gravity'
import { newPlanet } from '../../src/simulation/placement'
import { splitCrust,breakupSpeed,ejecta } from '../../src/simulation/crust'

function crossing(y=0):Body[]{
  return [
    {id:4,mass:1,radius:.08,position:[-2,y,0],velocity:[630,2,1]},
    {id:8,mass:2,radius:.12,position:[2,0,0],velocity:[-300,2,1]}
  ]
}

test('a fast crossing shatters both planets once and conserves launch momentum, volume and mass',()=>{
  const pair=crossing()
  const impacts:Impact[]=[]
  collisionStep(pair,1/120,0,e=>impacts.push(e))
  expect(pair).toHaveLength(0)
  const hit=impacts[0]
  if(hit.kind!=='shatter') throw Error('Expected fragmentation')
  const debris=new Debris(42)
  debris.shatter(hit)
  debris.advance([],1/120)
  const rocks=debris.rocks
  expect(rocks).toHaveLength(rocksPerImpact)
  expect(rocks.reduce((s,b)=>s+b.mass,0)).toBeCloseTo(3,12)
  expect(rocks.reduce((s,b)=>s+b.radius**3,0)).toBeCloseTo(.08**3+.12**3,12)
  expect(rocks.reduce((s,b)=>s+b.position[0]*b.mass/3,0)).toBeCloseTo(2/3+10/120,10)
  for(const [i,p] of [30,6,3].entries()){
    expect(rocks.reduce((s,b)=>s+b.mass*b.velocity[i],0)).toBeCloseTo(p,10)
  }
  collisionStep(pair,1/120,1/120,e=>impacts.push(e))
  expect(impacts).toHaveLength(1)
  expect(impacts[0].time).toBeCloseTo(3.8/930,7)
  expect(impacts[0].energy).toBeCloseTo(930**2/3,0)
})

test('the cut closes on every shared edge and repeats for a fixed seed',()=>{
  const plates=splitCrust(42)
  expect(plates).toEqual(splitCrust(42))
  expect(plates).not.toEqual(splitCrust(43))
  const edges=new Map<string,number>()
  for(const {corners,fraction} of plates){
    expect(fraction).toBeGreaterThan(0)
    corners.forEach((p,i)=>{
      expect(Math.hypot(...p)).toBeCloseTo(1,12)
      const key=[p.join(','),corners[(i+1)%4].join(',')].sort().join('/')
      edges.set(key,(edges.get(key)??0)+1)
    })
  }
  expect(edges.size).toBe(128)
  expect([...edges.values()].every(n=>n===2)).toBe(true)
})

test('unequal planets retain separate mass, volume and centroids with bounded launch speeds',()=>{
  for(const shift of [0,.16]){
    collisionStep(crossing(shift),1/120,0,hit=>{
      if(hit.kind!=='shatter')throw Error('Expected rocky contact')
      const rocks=ejecta(hit,33)
      for(const [side,parent] of hit.parents.entries()){
        const parts=rocks.filter(r=>r.source===hit.planets[side])
        expect(parts).toHaveLength(64)
        expect(parts.reduce((s,r)=>s+r.mass,0)).toBeCloseTo(parent.mass,12)
        expect(parts.reduce((s,r)=>s+r.radius**3,0)).toBeCloseTo(parent.radius**3,12)
        for(let k=0;k<3;k++)expect(parts.reduce((s,r)=>s+r.mass*r.position[k],0)/parent.mass).toBeCloseTo(parent.position[k],11)
      }
      const meanSquare=rocks.reduce((s,r)=>s+r.mass*r.velocity.reduce((v,x,k)=>v+(x-hit.velocity[k])**2,0),0)/hit.mass
      expect(Math.sqrt(meanSquare)).toBeCloseTo(breakupSpeed(hit),10)
      expect(breakupSpeed(hit)).toBeLessThanOrEqual(4.5)
      expect(breakupSpeed({...hit,energy:0})).toBeCloseTo(.34)
      expect(breakupSpeed({...hit,energy:1})).toBeGreaterThan(.34)
    })
  }
})

test('a near miss passes, and a star absorbs overlapping bodies in a bounded chain',()=>{
  const pair=crossing(.201)
  const events:Impact[]=[]
  collisionStep(pair,1/120,0,e=>events.push(e))
  expect(events).toHaveLength(0)
  expect(pair).toHaveLength(2)
  pair.push({...structuredClone(pair[0]),id:12})
  pair[0].star=true
  for(const b of pair) b.position=[0,0,0]
  collisionStep(pair,1/120,1,e=>events.push(e))
  expect(events).toHaveLength(2)
  expect(pair).toHaveLength(1)
  expect(pair[0].mass).toBe(4)
  expect(pair[0].velocity.every(Number.isFinite)).toBe(true)
})

test('held bodies are isolated, removals preserve later identities and reset restores all buffers',()=>{
  const extra:Body={id:12,mass:.001,radius:.1,position:[0,0,0],velocity:[0,0,0]}
  const sim=new Simulation(7,[...crossing(),extra])
  sim.enqueue({type:'hold',id:12})
  sim.frame(0)
  sim.frame(9)
  expect(sim.bodies.map(b=>b.id)).toEqual([12])
  expect(sim.sample()[0]).toEqual(extra)
  sim.enqueue({type:'release',body:{...extra,position:[0,30,0]}})
  sim.frame(9)
  expect(sim.bodies[0].position).toEqual([0,30,0])
  sim.enqueue({type:'reset'})
  sim.frame(10)
  expect(sim.sample()).toEqual([...crossing(),extra])
  expect(sim.impacts).toHaveLength(0)
  expect(sim.debris.rocks).toHaveLength(0)
})

test('the staged collision matches the forecast, survives new creation, and replays after reset',()=>{
  const sim=new Simulation(42,firstLightBodies())
  function run(){
    sim.enqueue({type:'stage'})
    sim.frame(0)
    sim.paths.refresh()
    const time=sim.paths.impactTick(4)
    expect(time).toBeLessThan(480)
    expect(sim.paths.impactTick(5)).toBe(time)
    for(let i=1;i<=180;i++){sim.frame(i*1000/60);sim.sample()}
    expect(sim.impacts).toHaveLength(1)
    expect(sim.impacts[0].time*120).toBeCloseTo(time,8)
    expect(sim.bodies.map(b=>b.id)).toEqual([0,1,2,3])
    expect(sim.sample()).toHaveLength(4)
    expect(sim.debris.rocks).toHaveLength(rocksPerImpact)
    const body=newPlanet(sim.bodies[0],sim.nextId,[20,15,1],800)
    sim.enqueue({type:'create',body})
    sim.frame(3000)
    expect(sim.bodies[4].id).toBe(6)
    sim.paths.refresh()
    return structuredClone([sim.impacts[0],sim.debris.rocks])
  }
  const first=run()
  sim.enqueue({type:'reset'})
  sim.frame(4000)
  expect(run()).toEqual(first)
})

test('asteroids outlive the flash, follow the simulation clock and are pulled into a star',()=>{
  const sim=new Simulation(42,firstLightBodies())
  sim.enqueue({type:'stage'})
  for(let i=0;i<=540;i++) sim.frame(i*1000/60)
  expect(sim.impacts).toHaveLength(0)
  expect(sim.debris.rocks.length).toBeGreaterThan(80)
  const before=structuredClone(sim.debris.rocks)
  sim.enqueue({type:'pause',value:true})
  sim.frame(9020)
  sim.frame(9040)
  expect(sim.debris.rocks).toEqual(before)
  sim.enqueue({type:'toggle'})
  sim.frame(9060)
  sim.frame(9080)
  expect(sim.debris.rocks[0].position).not.toEqual(before[0].position)
  const rock=sim.debris.rocks[0]
  rock.position=[4,0,0]
  rock.velocity=[0,0,0]
  const sun={...sim.bodies[0],position:[0,0,0] as [number,number,number]}
  sim.debris.advance([sun],sim.debris.epoch+1/120)
  expect(rock.velocity[0]).toBeLessThan(0)
  rock.position=[0,0,0]
  sim.debris.advance([sun],sim.debris.epoch+1/120)
  expect(sim.debris.rocks.includes(rock)).toBe(false)
})

test('successive impacts evict the oldest rocks without filling the planet slots',()=>{
  const sim=new Simulation(42,crossing())
  sim.frame(0)
  sim.frame(10)
  const event=sim.impacts[0]
  if(event.kind!=='shatter') throw Error('Expected fragmentation')
  for(let i=1;i<=rockLimit/rocksPerImpact;i++) sim.debris.shatter({...event,time:i})
  expect(sim.debris.rocks).toHaveLength(rockLimit)
  expect(sim.debris.rocks[0].born).toBe(1)
  expect(sim.bodies).toHaveLength(0)
})
