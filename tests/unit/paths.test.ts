import { expect,test } from 'vitest'
import { Vector3 } from 'three'
import { Simulation } from '../../src/core/simulation'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { forecastTicks,historyTicks,stride,ticksPerSecond } from '../../src/simulation/paths'
import { forecastMarkers,OrbitFrame,ribbon } from '../../src/render/trails'
import { newPlanet } from '../../src/simulation/placement'

function point(sim:Simulation,i:number,t:number){
  const out=new Float64Array(3)
  sim.paths.point(i,t,out,0)
  return Array.from(out)
}

test('following a drifting star keeps trails, forecast and glints on its planets through accretion',()=>{
  const star={...firstLightBodies()[0],id:4}
  star.position=[0,0,0]
  star.velocity=[.7,-.3,2.5]
  const planet=newPlanet(star,6,[4,0,0],190)
  const falling=newPlanet(star,7,[0,3,0],190)
  falling.velocity=[...star.velocity]
  const sim=new Simulation(5,[star,planet,falling])
  const paths=sim.paths
  const future=ribbon(new Vector3(),true),past=ribbon(new Vector3())
  const glints=forecastMarkers()
  const frame=new OrbitFrame()
  sim.frame(0)
  paths.refresh()
  const impact=paths.impactTick(0)
  expect(impact).toBeGreaterThan(0)
  expect(impact).toBeLessThan(ticksPerSecond)
  expect(point(sim,0,impact)).toEqual(point(sim,2,impact))
  frame.follow(paths,0,0,1)
  future.update(paths,1,0,1280,720,frame)
  glints.update(paths,1,0,1,frame)
  const strip=future.mesh.geometry.getAttribute('position')
  const markers=glints.mesh.geometry.getAttribute('position')
  for(let k=1;k<=forecastTicks;k++){
    sim.frame(k*1000/ticksPerSecond)
    if(k%stride!==0)continue
    const relative=new Vector3(...sim.bodies[1].position).sub(new Vector3(...sim.bodies[0].position))
    expect(new Vector3().fromBufferAttribute(strip,2*k/stride).distanceTo(relative)).toBeLessThan(2e-6)
    if(k%ticksPerSecond===0){
      const dot=new Vector3().fromBufferAttribute(markers,k/ticksPerSecond-1)
      expect(dot.distanceTo(relative)).toBeLessThan(2e-6)
    }
  }
  expect(sim.bodies.map(b=>b.id)).toEqual([4,6])
  paths.refresh()
  const center=new Vector3(...sim.bodies[0].position)
  for(const weight of [1,.5,0]){
    frame.clear()
    if(weight)frame.follow(paths,0,forecastTicks,weight)
    past.update(paths,1,forecastTicks,1280,720,frame)
    const oldest=new Vector3().fromBufferAttribute(past.mesh.geometry.getAttribute('position'),2*forecastTicks/stride)
    expect(oldest.distanceTo(new Vector3(...planet.position).addScaledVector(center,weight))).toBeLessThan(2e-6)
  }
})

test('all three forecasts match future fractional frames across a refresh boundary',()=>{
  const sim=new Simulation(7,firstLightBodies())
  const frame=(tick:number)=>sim.frame(tick*1000/ticksPerSecond)
  frame(0)
  sim.paths.refresh()
  frame(6)
  frame(11.75)
  sim.paths.refresh()
  const probe=11.75+forecastTicks
  const predicted=[1,2,3].map(i=>point(sim,i,probe))
  frame(12)
  sim.paths.refresh()
  for(let i=1;i<=3;i++) expect(point(sim,i,probe)).toEqual(predicted[i-1])
  for(let k=16;k<probe;k+=4) frame(k)
  frame(probe)
  // Millisecond frame timestamps round slightly when converted back to ticks.
  sim.sample().slice(1).forEach((body,i)=>body.position.forEach((value,j)=>{
    expect(Math.abs(value-predicted[i][j])).toBeLessThan(1e-12)
  }))
})

test('when the cache wraps, history still spans exactly ten seconds and both ribbon edges fit',()=>{
  const sim=new Simulation(1,firstLightBodies())
  const past=ribbon(new Vector3(1,.5,.2))
  const future=ribbon(new Vector3(1,.9,.3),true)
  function draw(){
    sim.paths.refresh()
    for(const strip of [past,future]){
      strip.update(sim.paths,1,sim.seconds*ticksPerSecond,1366,768)
      const g=strip.mesh.geometry
      const end=g.drawRange.count
      if(!end) continue
      const max=Math.max(...g.index!.array.slice(0,end))
      for(const name of ['position','nextPoint']){
        const attr=g.getAttribute(name)
        expect(max).toBeLessThan(attr.count)
        expect(attr.array.every(Number.isFinite)).toBe(true)
      }
    }
  }
  sim.frame(0)
  const end=historyTicks*2+stride*7
  let oldest:number[]=[]
  for(let k=stride;k<=end;k+=stride){
    sim.frame(k*1000/ticksPerSecond)
    if(k===end-historyTicks) oldest=sim.bodies[1].position.slice()
    if(k===stride||k===historyTicks/2) draw()
  }
  draw()
  expect(point(sim,1,end-historyTicks)).toEqual(oldest)
  expect(past.mesh.geometry.drawRange.count).toBe(6*historyTicks/stride)
  sim.enqueue({type:'reset'})
  sim.frame(30000)
  draw()
  expect(past.mesh.geometry.drawRange.count).toBe(0)
  expect(point(sim,1,0)).toEqual(firstLightBodies()[1].position)
})

test('forecast detects swept contact within a tick and invalidates after a velocity change',()=>{
  const sim=new Simulation(9,[
    {id:0,mass:.001,radius:.1,position:[0,0,0],velocity:[0,0,0]},
    {id:1,mass:.001,radius:.1,position:[1,0,0],velocity:[-240,0,0]}
  ])
  sim.frame(0)
  const before=structuredClone(sim.bodies)
  sim.paths.refresh()
  expect(sim.paths.impactTick(1)).toBeCloseTo(.4,6)
  expect(sim.bodies).toEqual(before)
  sim.enqueue({type:'velocity',id:1,value:[-240,100,0]})
  sim.frame(0)
  sim.paths.refresh()
  expect(sim.paths.impactTick(1)).toBe(Infinity)
})
