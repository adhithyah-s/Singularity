import { expect,test } from 'vitest'
import { Simulation,ticksPerSecond } from '../../src/core/simulation'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { circularSpeed,leapfrog,softening,type Body } from '../../src/simulation/gravity'

test('four-second forecast matches live gravity and reset clears the time window',()=>{
  const sim=new Simulation(42,firstLightBodies())
  sim.frame(0)
  sim.paths.refresh()
  const point=new Float64Array(3)
  sim.paths.point(2,480,point,0)
  for(let i=1;i<=240;i++) sim.frame(i*1000/60)
  expect(Array.from(point)).toEqual(sim.bodies[2].position)
  sim.enqueue({type:'reset'})
  sim.frame(4100)
  sim.paths.refresh()
  sim.paths.point(2,0,point,0)
  expect(Array.from(point)).toEqual(firstLightBodies()[2].position)
  expect(sim.seconds).toBe(0)
})

function energy(bodies:Body[]){
  let total=0
  for(const [i,b] of bodies.entries()){
    total+=.5*b.mass*Math.hypot(...b.velocity)**2
    for(let j=0;j<i;j++){
      const a=bodies[j]
      const offset=b.position.map((x,k)=>x-a.position[k])
      total-=a.mass*b.mass/Math.hypot(...offset,softening)
    }
  }
  return total
}

test('ten periods of the reference binary stay within the 1% energy budget',()=>{
  const r=10, m=.01, speed=circularSpeed(100+m,r)
  const pair:Body[]=[
    {id:0,mass:100,radius:1.5,position:[0,0,0],velocity:[0,-speed*m/(100+m),0]},
    {id:1,mass:m,radius:.01,position:[r,0,0],velocity:[0,speed*100/(100+m),0]}
  ]
  const start=energy(pair)
  const steps=Math.round(10*2*Math.PI*r/speed*ticksPerSecond)
  let worst=0
  for(let i=0;i<steps;i++){
    leapfrog(pair,1/ticksPerSecond)
    worst=Math.max(worst,Math.abs(energy(pair)/start-1))
  }
  console.log('Ten periods, peak relative energy drift', worst)
  expect(worst).toBeLessThan(.01)
  expect(Math.hypot(pair[1].position[0]-r,pair[1].position[1])).toBeLessThan(.03)
})

test('unequal masses exchange opposite impulses and coincident bodies stay finite',()=>{
  const pair=firstLightBodies().slice(0,2)
  for(const b of pair) b.velocity=[0,0,0]
  leapfrog(pair,1/120)
  expect(pair[0].velocity[0]).toBeLessThan(0)
  for(let k=0;k<3;k++){
    expect(pair[0].velocity[k]*pair[0].mass+pair[1].velocity[k]*pair[1].mass).toBeCloseTo(0,16)
  }
  for(const b of pair){b.position=[0,0,0]; b.velocity=[0,0,0]}
  leapfrog(pair,1/120)
  expect(pair.every(b=>b.velocity.every(x=>x===0))).toBe(true)
})

test('one moving star and three planets stay bound for 1000 simulated seconds',()=>{
  const bodies=firstLightBodies()
  expect(bodies).toHaveLength(4)
  const start=energy(bodies)
  const x=bodies[0].position[0]
  let worst=0
  for(let i=0;i<120000;i++){
    leapfrog(bodies,1/120)
    if(i%120===0) worst=Math.max(worst,Math.abs(energy(bodies)/start-1))
  }
  expect(bodies[0].position[0]).not.toBe(x)
  expect(worst).toBeLessThan(.00001)
  for(const [i,planet] of bodies.slice(1).entries()){
    const distance=Math.hypot(...planet.position)
    expect(distance).toBeGreaterThan([5,14,21][i])
    expect(distance).toBeLessThan([9,16,27][i])
  }
  for(let k=0;k<3;k++){
    expect(bodies.reduce((n,b)=>n+b.mass*b.position[k],0)).toBeCloseTo(0,9)
  }
})

test('interpolation, reset and render cadence preserve all four trajectories',()=>{
  const initial=firstLightBodies()
  const sim=new Simulation(42,initial)
  sim.frame(0)
  sim.frame(1000/240)
  const midway=structuredClone(sim.sample())
  expect(sim.bodies).toEqual(initial)
  sim.frame(1000/120)
  expect(midway[1].position[0]).toBeCloseTo((initial[1].position[0]+sim.bodies[1].position[0])/2,12)
  const run=(hz:number)=>{
    sim.enqueue({type:'reset'})
    sim.frame(0)
    expect(sim.bodies).toEqual(initial)
    expect(sim.sample()).toEqual(initial)
    for(let i=1;i<=hz*10;i++){sim.frame(1000*i/hz);sim.sample()}
    return structuredClone(sim.bodies)
  }
  const reference=run(30)
  expect(run(60)).toEqual(reference)
  expect(run(144)).toEqual(reference)
})

test('the same four-body system reaches identical states at 60 and 144 Hz',()=>{
  function run(hz:number){
    const sim=new Simulation(42,firstLightBodies())
    for(let frame=0;frame<=hz*60;frame++){
      sim.frame(frame*1000/hz)
      sim.sample()
    }
    expect(sim.tick).toBe(60*ticksPerSecond)
    return sim.bodies
  }
  expect(run(144)).toEqual(run(60))
})
