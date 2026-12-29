import { expect,test } from 'vitest'
import { Simulation,type Body } from '../../src/core/simulation'
import { recording,validateReplay } from '../../src/core/replay'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { newBlackHole,newStar } from '../../src/simulation/placement'
import { Overview } from '../../src/render/overview'

function drift(bodies:Body[]){
  const mass=bodies.reduce((s,b)=>s+b.mass,0)
  return [0,1,2].map(k=>bodies.reduce((s,b)=>s+b.mass*b.velocity[k],0)/mass)
}

test.each([180,1500])('assisted companion (%i ms) shares the orbit in a moving frame',age=>{
  const [sun]=firstLightBodies()
  sun.position=[0,0,0]
  sun.velocity=[1,-.2,3]
  const sim=new Simulation(42,[sun])
  const star=newStar(sun,1,[18,0,0],age)
  const relative=star.velocity[2]-sun.velocity[2]
  const fraction=star.mass/(sun.mass+star.mass)
  sim.enqueue({type:'create',body:star,balance:true})
  sim.frame(0)
  const [a,b]=sim.bodies
  expect(a.velocity[2]-sun.velocity[2]).toBeCloseTo(-relative*fraction,11)
  expect(b.velocity[2]-sun.velocity[2]).toBeCloseTo(relative*(1-fraction),11)
  const overview=new Overview()
  for(let frame=1;frame<=1200;frame++){
    sim.frame(frame*1000/30)
    if(frame%30)continue
    const center=overview.update(sim.sample(),sim.seconds).toArray()
    center.forEach((x,k)=>expect(x).toBeCloseTo(sun.velocity[k]*sim.seconds+(k===0?18*fraction:0),8))
    const radius=(body:Body)=>Math.hypot(...body.position.map((x,k)=>x-center[k]))
    expect(radius(a)).toBeCloseTo(18*fraction,4)
    expect(radius(b)).toBeCloseTo(18*(1-fraction),4)
  }
  expect(sim.events).toHaveLength(0)
})

test('preview, release and replay agree without changing existing satellite speeds relative to the Sun',()=>{
  const initial=firstLightBodies()
  const sim=new Simulation(42,initial)
  const star=newStar(initial[0],4,[32,0,0],1500)
  sim.paths.refresh(star,true)
  const predicted=new Float64Array(3)
  sim.paths.point(4,120,predicted,0)
  expect(sim.bodies).toEqual(initial)
  sim.enqueue({type:'create',body:star,balance:true})
  sim.frame(0)
  drift(sim.bodies).forEach(v=>expect(v).toBeCloseTo(0,12))
  initial.forEach((body,i)=>body.velocity.forEach((v,k)=>{
    expect(sim.bodies[i].velocity[k]-sim.bodies[0].velocity[k]).toBeCloseTo(v-initial[0].velocity[k],12)
  }))
  for(let frame=1;frame<=30;frame++)sim.frame(frame*1000/30)
  expect(sim.bodies[4].position).toEqual(Array.from(predicted))
  const moved=newStar(sim.bodies[0],4,[0,4,32],1500)
  sim.enqueue({type:'hold',id:4})
  sim.enqueue({type:'release',body:moved,balance:true})
  sim.frame(1050)
  drift(sim.bodies).forEach(v=>expect(v).toBeCloseTo(0,12))
  const tape=recording(sim,'first-light',42)
  expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
})

test('manual launches and legacy recordings keep the original velocities',()=>{
  const initial=firstLightBodies()
  const sim=new Simulation(42,initial)
  const body=newStar(initial[0],4,[20,0,0],1500)
  body.velocity=[4,-3,8]
  sim.enqueue({type:'create',body})
  sim.frame(0)
  expect(sim.bodies).toEqual([...initial,body])
  const tape=recording(sim,'first-light',42)
  expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
})

test('overview hands off to a fast hole, then follows the largest surviving planet at any distance',()=>{
  const [sun,small,,planet]=firstLightBodies()
  const hole=newBlackHole(sun,4,[100,0,0])
  const view=new Overview()
  const start=view.update([sun],0).toArray()
  view.update([sun,hole],0).toArray().forEach((x,k)=>expect(x).toBeCloseTo(start[k],12))
  expect(view.update([sun,hole],2).x).toBeGreaterThan(80)
  small.position=[1e6,0,0]
  view.update([planet,hole,small],2.1)
  for(const t of [4,4.01,4.02]){
    hole.position=[t*100,-t*34,900]
    expect(view.update([planet,hole,small],t).toArray()).toEqual(hole.position)
  }
  view.update([small,planet],5)
  for(const t of [7,7.01,7.02]){
    planet.position=[-300,t*22,t*82]
    expect(view.update([small,planet],t).toArray()).toEqual(planet.position)
  }
  view.reset()
  expect(view.update([],0).toArray()).toEqual([0,0,0])
})
