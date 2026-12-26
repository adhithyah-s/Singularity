import { expect,test } from 'vitest'
import { Simulation } from '../../src/core/simulation'
import { diskHeat } from '../../src/render/horizon'
import { collisionStep,type Impact } from '../../src/simulation/collisions'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { horizonRadius,initialHoleMass,origin } from '../../src/simulation/horizon'
import { accretionDrag,type Vector } from '../../src/simulation/gravity'
import { newBlackHole,newPlanet } from '../../src/simulation/placement'

test('swept capture transfers mass and momentum once, including at high speed',()=>{
  const hole=newBlackHole(origin,4,[0,0,0])
  const planet=newPlanet(hole,5,[-4,0,0],1200)
  planet.velocity=[1300,0,0]
  const bodies=[planet,hole],hits:Impact[]=[]
  for(let i=0;i<3;i++) collisionStep(bodies,1/120,i/120,e=>hits.push(e))
  expect(hits).toHaveLength(1)
  expect(hits[0]).toMatchObject({kind:'capture',absorbed:5,survivor:4,incomingMass:planet.mass})
  expect(hits[0].time).toBeCloseTo((4-horizonRadius(initialHoleMass))/1300,5)
  expect(bodies).toEqual([hole])
  expect(hole.mass).toBeCloseTo(initialHoleMass+planet.mass,12)
  expect(hole.radius).toBeGreaterThan(horizonRadius(initialHoleMass))
  expect(hole.mass*hole.velocity[0]).toBeCloseTo(planet.mass*1300,9)
  expect(diskHeat(hits,4,0)).toBe(0)
  expect(diskHeat(hits,4,.25)).toBeGreaterThan(.5)
  expect(diskHeat(hits,4,3)).toBeLessThan(diskHeat(hits,4,.25))
  expect(diskHeat(hits,4,6.1)).toBe(0)
  expect(diskHeat(hits,6,.25)).toBe(0)
})

test('a fast grazing flyby curves without crossing the capture boundary',()=>{
  const hole=newBlackHole(origin,4,[0,0,0])
  const planet=newPlanet(hole,5,[-6,1.8,0],1300)
  planet.velocity=[50,0,0]
  const pair=[hole,planet]
  for(let i=0;i<36;i++) collisionStep(pair,1/120,i/120,()=>{throw Error('false capture')})
  expect(planet.velocity[1]).toBeLessThan(-1)
  expect(planet.position[0]).toBeGreaterThan(5)
})

test('capture of the Sun matches the forecast and removal leaves an editable empty scene',()=>{
  const sun=firstLightBodies()[0]
  const hole=newBlackHole(sun,4,[5,0,0])
  const sim=new Simulation(42,[sun,hole])
  sim.frame(0)
  sim.paths.refresh()
  const predicted=sim.paths.impactTick(0)
  expect(predicted).toBeLessThan(480)
  expect(sim.paths.captureTick(0)).toBe(predicted)
  expect(sim.paths.captureTick(1)).toBe(Infinity)
  for(let i=1;i<100;i++) sim.frame(i*1000/60)
  expect(sim.impacts[0].time*120).toBeCloseTo(predicted,8)
  const hit=sim.impacts[0]
  if(hit.kind!=='capture') throw Error('Expected solar capture')
  expect(hit.approach!.length).toBeGreaterThan(10)
  expect(Math.hypot(...hit.approach![0])).toBeLessThan(Math.hypot(...hit.approach!.at(-1)!))
  expect(sim.sample()).toHaveLength(1)
  expect(sim.sample()[0]).toMatchObject({id:4,hole:true,mass:initialHoleMass+sun.mass})
  sim.enqueue({type:'removeHole'})
  sim.frame(1700)
  sim.paths.refresh()
  expect(sim.sample()).toHaveLength(0)
  sim.enqueue({type:'create',body:newBlackHole(origin,5,[3,0,0])})
  sim.frame(1701)
  expect(sim.sample()[0].velocity).toEqual([0,0,0])
})

test('only one hole may exist and removal or reset rearms creation while paused',()=>{
  const sim=new Simulation(42,firstLightBodies(),true)
  const arm=(id:number,x:number)=>sim.enqueue({type:'create',body:newBlackHole(sim.bodies[0],id,[x,0,0])})
  arm(4,0)
  arm(4,35)
  arm(5,-35)
  sim.frame(0)
  expect(sim.sample().filter(b=>b.hole).map(b=>b.id)).toEqual([4])
  sim.enqueue({type:'removeHole'})
  arm(5,-35)
  sim.frame(20)
  expect(sim.sample().filter(b=>b.hole).map(b=>b.id)).toEqual([5])
  sim.enqueue({type:'reset'})
  sim.frame(30)
  expect(sim.sample()).toEqual(firstLightBodies())
})

test('the full default system falls into the hole at multiple distances and orientations',()=>{
  const positions:Vector[]=[[5,0,0],[-15,2,-1],[0,12,0],[20,0,0],[25,8,-5]]
  for(const offset of positions){
    const bodies=firstLightBodies()
    const sun=bodies[0]
    const hole=newBlackHole(sun,4,sun.position.map((v,i)=>v+offset[i]) as Vector)
    expect(hole.velocity).toEqual(sun.velocity)
    bodies.push(hole)
    const mass=bodies.reduce((sum,b)=>sum+b.mass,0)
    const hits:Impact[]=[]
    for(let i=0;i<15*120&&bodies.length>1;i++) collisionStep(bodies,1/120,i/120,e=>hits.push(e))
    expect(hits.map(e=>e.kind==='capture'?e.absorbed:-1).sort()).toEqual([0,1,2,3])
    expect(bodies).toEqual([hole])
    expect(hole.mass).toBeCloseTo(mass,10)
  }
})

test('a circularly launched planet spirals in at the time predicted by the live solver',()=>{
  const hole=newBlackHole(origin,4,[0,0,0])
  const planet=newPlanet(hole,5,[10,0,0],750)
  const sim=new Simulation(42,[hole,planet])
  sim.frame(0)
  sim.paths.refresh()
  const predicted=sim.paths.captureTick(1)
  expect(predicted).toBeGreaterThan(120)
  expect(predicted).toBeLessThan(480)
  for(let i=1;i<=240;i++) sim.frame(i*1000/60)
  expect(sim.impacts).toHaveLength(1)
  expect(sim.impacts[0].time*120).toBeCloseTo(predicted,7)
  expect(sim.sample().map(b=>b.id)).toEqual([4])
})

test('accretion removes sideways speed from bound pairs without changing their linear momentum',()=>{
  const hole=newBlackHole(origin,4,[0,0,0])
  const sun=firstLightBodies()[0]
  sun.position=[10,0,0]
  hole.velocity=[5,3,0]
  sun.velocity=[2,9,0]
  const momentum=()=>sun.velocity[1]*sun.mass+hole.velocity[1]*hole.mass
  const before=momentum()
  accretionDrag(hole,sun,sun.mass,1/120)
  expect(momentum()).toBeCloseTo(before,10)
  expect(sun.velocity[1]-hole.velocity[1]).toBeLessThan(6)
  expect(sun.velocity[0]-hole.velocity[0]).toBe(-3)
  sun.velocity=[2,50,0]
  accretionDrag(hole,sun,sun.mass,1/120)
  expect(sun.velocity).toEqual([2,50,0])
})
