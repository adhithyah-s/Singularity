import {expect,test} from 'vitest'
import {PerspectiveCamera,Points,Scene,Texture} from 'three'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {diskInner,diskOuter,drift,grainAt,orbitalClock,protostar,transit,youngStar} from '../../src/simulation/protostar'
import {nursery} from '../../src/render/nursery'
import {scenes} from '../../src/simulation/scenes'
import {newPlanet} from '../../src/simulation/placement'

test('grains accelerate inwards at the local Kepler rate over a full crossing',()=>{
  expect(grainAt(0).radius).toBeCloseTo(diskOuter)
  expect(grainAt(transit).radius).toBeCloseTo(diskInner)
  const [star]=protostar()
  const rate=orbitalClock(star,1)
  let previous=0
  for(let i=1;i<100;i++){
    const age=transit*i/100,h=.0001
    const a=grainAt(age-h),b=grainAt(age+h),r=grainAt(age).radius
    const speed=rate*(b.angle-a.angle)/(2*h)
    expect(speed).toBeCloseTo(Math.sqrt(star.mass/(r*star.radius)**3),6)
    expect(speed).toBeGreaterThan(previous)
    expect((b.radius-a.radius)/(2*h)).toBeCloseTo(-drift/Math.sqrt(r),6)
    previous=speed
  }
})

test('both views support an orbiting planet, collapse, replay and reset',()=>{
  for(const id of ['protostar','stellar-jets'] as const){
    const scene=scenes[id]
    const sim=new Simulation(scene.seed,scene.bodies())
    const [star]=sim.bodies
    sim.enqueue({type:'create',body:newPlanet(star,sim.nextId,[7,0,0],240)})
    for(let i=0;i<=360;i++)sim.frame(1000*i/60)
    expect(sim.bodies[1].position[0]).toBeLessThan(0)
    expect(Math.hypot(...sim.bodies[1].position)).toBeCloseTo(7,2)
    sim.enqueue({type:'supernova',id:star.id})
    sim.frame(6050)
    expect(sim.bodies.some(youngStar)).toBe(false)
    const tape=recording(sim,id,scene.seed)
    expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
    sim.enqueue({type:'reset'})
    sim.frame(6100)
    expect(sim.bodies.find(youngStar)).toEqual(scene.bodies()[0])
  }
})

test('the outflow and disk travel with their source and release shared geometry',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera()
  const field=nursery(scene,new Texture())
  const [star]=protostar()
  star.position=[2,-3,5]
  field.render(star,0,42,camera,768,false,false,false)
  const group=scene.children[0]
  expect(group.position.toArray()).toEqual(star.position)
  const swarms=group.children.filter(m=>m instanceof Points)
  expect(swarms.filter(m=>m.visible)).toHaveLength(1)
  expect(swarms[0].geometry.drawRange.count).toBe(36000)
  field.render(star,3,42,camera,768,true,false,true)
  expect(swarms.filter(m=>m.visible)).toHaveLength(2)
  expect(swarms[1].geometry).toBe(swarms[0].geometry)
  expect(swarms[0].geometry.drawRange.count).toBe(18000)
  field.render(undefined,4,42,camera,768,false,false,true)
  expect(group.visible).toBe(false)
  field.dispose()
  expect(scene.children).toHaveLength(0)
})
