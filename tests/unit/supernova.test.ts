import {expect,test} from 'vitest'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {scenes} from '../../src/simulation/scenes'
import {newPlanet,orbitVelocity} from '../../src/simulation/placement'

test('stellar mass loss changes orbital speeds, preserves momentum and keeps the remnant after the shell fades',()=>{
  const sim=new Simulation(42,scenes['first-light'].bodies())
  const [star,planet]=sim.bodies
  const before=structuredClone(star)
  const prior=Math.hypot(...orbitVelocity(star,planet))
  for(const id of [1,0,0])sim.enqueue({type:'supernova',id})
  sim.frame(0)
  expect(sim.outbursts).toHaveLength(1)
  expect(sim.commands).toHaveLength(1)
  expect(sim.sample()[0]).toMatchObject({id:0,neutron:true,mass:38,radius:.24})
  const shell=sim.outbursts[0]
  expect(star.mass+shell.ejected).toBe(before.mass)
  expect(star.velocity).toEqual(before.velocity)
  expect(shell.velocity).toEqual(before.velocity)
  expect(Math.hypot(...orbitVelocity(star,planet))).toBeLessThan(prior)
  for(let i=1;i<=780;i++)sim.frame(i*1000/60)
  expect(sim.outbursts).toHaveLength(0)
  expect(star.neutron).toBe(true)
  sim.enqueue({type:'reset'});sim.frame(14000)
  expect(sim.bodies[0]).toEqual(before)
})

test('a moving supernova replays at its exact tick and forged cores are rejected',()=>{
  const sim=new Simulation(711)
  sim.load(711,scenes['binary-dawn'].bodies(),false)
  sim.frame(0);sim.frame(50)
  sim.enqueue({type:'supernova',id:5});sim.frame(80)
  const tape=recording(sim,'binary-dawn',711)
  expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
  expect(tape.commands[0].tick).toBe(6)
  delete tape.snapshot.bodies[1].neutron
  expect(()=>validateReplay(JSON.stringify(tape))).toThrow()
})

test('a neutron star stays compact when it absorbs a planet and can fall into a hole',()=>{
  const sim=new Simulation(42,scenes['first-light'].bodies())
  sim.enqueue({type:'supernova',id:0});sim.frame(0)
  const core=sim.bodies[0]
  const [x,y,z]=core.position
  const p=newPlanet(core,4,[x+.54,y,z],180)
  p.velocity=[-4,0,0]
  sim.enqueue({type:'create',body:p});sim.frame(24)
  expect(core.mass).toBeGreaterThan(38)
  expect(core.radius).toBe(.24)
  sim.enqueue({type:'create',body:{id:5,hole:true,mass:720,radius:1.38,position:[2,0,0],velocity:[-10,0,0]}})
  for(let i=1;i<=20;i++)sim.frame(24+i*10)
  expect(sim.bodies.some(b=>b.neutron)).toBe(false)
  expect(sim.impacts.some(e=>e.kind==='capture'&&e.absorbed===0)).toBe(true)
})
