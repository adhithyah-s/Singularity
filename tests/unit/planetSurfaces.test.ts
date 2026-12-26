import { expect,test } from 'vitest'
import { InstancedBufferGeometry,Mesh,PerspectiveCamera,Scene,Vector3 } from 'three'
import { Simulation } from '../../src/core/simulation'
import { debrisField } from '../../src/render/debris'
import { rocksPerImpact } from '../../src/simulation/debris'
import { PlanetPalette } from '../../src/render/planetPalette'
import { impactEffects,strength } from '../../src/render/impacts'
import { collisionStep,contactTime,type Impact } from '../../src/simulation/collisions'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { displayRadius,newPlanet } from '../../src/simulation/placement'

test('the original planets and hand-created worlds collide at their visible 3D surfaces',()=>{
  const [sun,...worlds]=firstLightBodies()
  worlds.push(newPlanet(sun,4,[0,0,0],300),newPlanet(sun,5,[0,0,0],1400))
  for(const first of worlds) for(const second of worlds){
    if(first===second) continue
    const [a,b]=structuredClone([first,second])
    const radius=displayRadius(a)+displayRadius(b)
    a.position=[0,0,0]
    b.position=[radius+.25,0,0]
    a.velocity=[0,0,0]
    b.velocity=[-1,0,0]
    expect(contactTime(a,b)).toBeCloseTo(.25,10)
    b.position=[0,0,radius+.1]
    expect(contactTime(a,b)).toBe(Infinity)
    b.position=[radius-.00001,0,0]
    const hits:Impact[]=[]
    const pair=[a,b]
    collisionStep(pair,1/120,0,e=>hits.push(e))
    expect(hits).toHaveLength(1)
    expect(pair).toHaveLength(0)
    expect(hits[0]).toMatchObject({kind:'shatter',mass:first.mass+second.mass})
    expect(hits[0].radius**3).toBeCloseTo(displayRadius(first)**3+displayRadius(second)**3,10)
  }
})

test('even gentle simultaneous contacts all produce a flash and a debris burst',()=>{
  const sun=firstLightBodies()[0]
  const worlds=Array.from({length:12},(_,i)=>newPlanet(sun,4+i,[8+Math.floor(i/2)*3,0,0],500))
  const hits:Impact[]=[]
  collisionStep(worlds,1/120,0,e=>hits.push(e))
  expect(hits).toHaveLength(6)
  expect(worlds).toHaveLength(0)
  expect(hits.every(e=>strength(e)>.5)).toBe(true)
  const scene=new Scene()
  const effects=impactEffects(scene)
  const camera=new PerspectiveCamera()
  effects.render(hits,.25,camera,1280,720,false)
  expect(scene.children.filter(m=>m.visible)).toHaveLength(12)
  effects.render([],0,camera,1280,720,false)
  expect(scene.children.filter(m=>m.visible)).toHaveLength(0)
  effects.dispose()
})

test('dust and rock instances share sub-tick motion, then only rocks remain until reset',()=>{
  const scene=new Scene()
  const field=debrisField(scene)
  const [sun]=firstLightBodies()
  const sim=new Simulation(7,[sun,newPlanet(sun,4,[18,0,0],700),newPlanet(sun,5,[18,0,0],700)])
  const draw=()=>field.render(sim.debris,sim.seconds,new Vector3(),false)
  sim.frame(0)
  draw()
  sim.frame(12.5)
  draw()
  const [rocks,dust]=scene.children as Mesh<InstancedBufferGeometry>[]
  expect(rocks.visible&&dust.visible).toBe(true)
  expect(rocks.geometry.instanceCount).toBe(rocksPerImpact)
  const data=rocks.geometry.getAttribute('centerSize')
  expect(dust.geometry.getAttribute('centerSize')).toBe(data)
  const first=sim.debris.rocks[0]
  expect(data.getZ(0)).toBeCloseTo(first.position[2]+first.velocity[2]/240,6)
  for(let i=1;i<=610;i++) sim.frame(12.5+i*1000/60)
  draw()
  expect(rocks.visible).toBe(true)
  expect(dust.visible).toBe(false)
  sim.enqueue({type:'reset'})
  sim.frame(11000)
  draw()
  expect(scene.children.some(m=>m.visible)).toBe(false)
  field.dispose()
})

test('new planet colors vary at equal distances and become lighter farther from the star',()=>{
  const palette=new PlanetPalette(42)
  const colors=new Set<string>()
  for(let id=4;id<=19;id++){
    palette.update(id,4)
    const inner=palette.pigment.clone()
    expect(inner.x).toBeGreaterThan(inner.y)
    expect(inner.y).toBeGreaterThan(inner.z)
    colors.add(inner.toArray().join(','))
    const detail=palette.detail.clone()
    palette.update(id,30)
    expect(palette.pigment.length()).toBeGreaterThan(inner.length())
    expect(palette.detail).toEqual(detail)
    palette.update(id,4)
    expect(palette.pigment).toEqual(inner)
  }
  expect(colors.size).toBe(16)
  const other=new PlanetPalette(43)
  other.update(19,4)
  expect(other.pigment).not.toEqual(palette.pigment)
})
