import {test,expect} from 'vitest'
import {Mesh,Matrix3,Points,PerspectiveCamera,ShaderMaterial,SphereGeometry,Vector3} from 'three'
import {scenes} from '../../src/simulation/scenes'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {cinderPeriod,flightArc,lavaWorld,vents} from '../../src/simulation/volcano'
import {fountains} from '../../src/render/fountains'
import {PlanetSpin} from '../../src/render/planetSpin'

for(const id of ['lava-world','lava-fountains'] as const){
  test(id+' keeps Cinder in orbit, repeats across display rates and survives replay',()=>{
    const preset=scenes[id]
    let last:number[]|undefined
    for(const hz of [30,60,144]){
      const sim=new Simulation(preset.seed,preset.bodies())
      for(let i=0;i<=60*hz;i++)sim.frame(1000*i/hz)
      const [sun,world]=sim.bodies
      const p=new Vector3(...world.position)
      expect(p.distanceTo(new Vector3(...sun.position))).toBeCloseTo(Math.sqrt(250),3)
      expect(p.multiplyScalar(world.mass).addScaledVector(new Vector3(...sun.position),sun.mass).length()).toBeLessThan(1e-8)
      if(last)expect(world.position).toEqual(last)
      last=world.position
      const tape=recording(sim,id,preset.seed)
      expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
    }
  })
}

test('ballistic trajectories reach the selected apex and intersect the crust on both ends',()=>{
  for(const h of [.04,.25,.66])for(const v of [.02,.43,.85]){
    const {e,a,half,duration}=flightArc(h,v)
    expect(a*(1+e)).toBeCloseTo(1+h,10)
    expect(duration).toBeGreaterThan(0)
    for(const s of [-1,1]){
      let q=s*half/(1+e)
      for(let i=0;i<3;i++)q-=(q+e*Math.sin(q)-s*half)/(1+e*Math.cos(q))
      expect(a*(1+e*Math.cos(q))).toBeCloseTo(1,5)
    }
  }
})

test('vents rotate with Cinder and reuse a single seeded particle buffer across quality changes',()=>{
  const spin=new PlanetSpin(),initial=new Matrix3()
  spin.update(1,0)
  initial.copy(spin.frame)
  spin.update(1,cinderPeriod/4)
  expect(spin.frame.equals(initial)).toBe(false)
  spin.update(1,cinderPeriod)
  expect(spin.frame.equals(initial)).toBe(true)
  const host=new Mesh(new SphereGeometry(),new ShaderMaterial({uniforms:{surfaceFrame:{value:spin.frame},magmaTime:{value:0}}}))
  const camera=new PerspectiveCamera(),body=lavaWorld()[1],field=fountains()
  const draw=(seed:number,eco=false)=>field.render(host,body,2.5,seed,camera,768,eco,false)
  draw(472)
  const spray=host.children[0] as Points
  const {position,orbit,transverse}=spray.geometry.attributes
  expect(spray.geometry.drawRange.count).toBe(24000)
  const start=orbit.array.slice(0,24)
  for(let i=0;i<24;i++){
    const n=new Vector3().fromBufferAttribute(position,i)
    expect(n.distanceTo(vents[i%4])).toBeLessThan(1e-6)
    expect(n.dot(new Vector3().fromBufferAttribute(transverse,i))).toBeCloseTo(0,5)
  }
  draw(472,true)
  expect(spray.geometry.drawRange.count).toBe(12000)
  expect(orbit.array.slice(0,24)).toEqual(start)
  draw(90)
  expect(orbit.array.slice(0,24)).not.toEqual(start)
  draw(472)
  expect(orbit.array.slice(0,24)).toEqual(start)
  expect(spray.geometry.attributes.orbit).toBe(orbit)
  field.render(undefined,undefined,0,472,camera,768,false,false)
  expect(host.children).toHaveLength(0)
  field.dispose()
  host.material.dispose()
  host.geometry.dispose()
})
