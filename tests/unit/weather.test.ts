import {expect,test} from 'vitest'
import {Vector3,Vector4} from 'three'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {scenes} from '../../src/simulation/scenes'
import {lightning} from '../../src/simulation/weather'

for(const id of ['polar-night','storm-eye'] as const){
  test(id+' has a balanced orbit and replays after a full spin',()=>{
    const scene=scenes[id]
    const sim=new Simulation(scene.seed,scene.bodies())
    const [sun,planet]=sim.bodies
    const separation=()=>new Vector3(...sun.position).distanceTo(new Vector3(...planet.position))
    const initial=separation()
    for(let i=0;i<=720;i++)sim.frame(1000*i/60)
    for(const key of ['velocity','position'] as const){
      const total=new Vector3(...sun[key]).multiplyScalar(sun.mass)
      total.addScaledVector(new Vector3(...planet[key]),planet.mass)
      expect(total.length()).toBeLessThan(1e-8)
    }
    expect(separation()).toBeCloseTo(initial,5)
    expect(validateReplay(JSON.stringify(recording(sim,id,scene.seed))).scene).toBe(id)
  })
}

test('lightning has a continuous envelope, fixed surface anchors and no reduced-motion flashes',()=>{
  const cell=new Vector4(),anchor=new Vector3()
  let last=0,count=0
  for(let tick=0;tick<3600;tick++){
    const t=tick/120
    expect(lightning(cell,t,true).w).toBe(0)
    const {x,y,z,w}=lightning(cell,t,false)
    expect(Math.abs(w-last)).toBeLessThan(.1)
    expect(w>=0&&w<=1).toBe(true)
    if(w>0){
      if(!last){anchor.set(x,y,z);count++}
      expect(anchor.length()).toBeCloseTo(1,10)
      expect(anchor.toArray()).toEqual([x,y,z])
    }
    last=w
  }
  expect(count).toBeGreaterThan(20)
})
