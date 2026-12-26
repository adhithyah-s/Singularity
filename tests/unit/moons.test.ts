import { expect,test } from 'vitest'
import { displayRadius,leapfrog } from '../../src/simulation/gravity'
import { twinMoons } from '../../src/simulation/moons'
import { EclipseCasters } from '../../src/render/eclipses'

test('only bodies between a receiver and its light can cast shadows, including during a drag',()=>{
  const [sun,giant,a,b]=twinMoons()
  sun.position=[0,0,30]
  giant.position=[0,0,0]
  a.position=[0,0,2]
  b.position=[.6,0,3]
  const bodies=[sun,giant,a,b]
  const shadows=new EclipseCasters()
  shadows.update(giant,sun,bodies)
  expect(shadows.near.toArray()).toEqual([...a.position,displayRadius(a)])
  expect(shadows.far.toArray()).toEqual([...b.position,displayRadius(b)])
  b.position=[0,0,-3]
  shadows.update(giant,sun,bodies,2,{...a,position:[4,0,2]})
  expect([shadows.near.w,shadows.far.w]).toEqual([0,0])
  shadows.update(b,sun,bodies)
  expect(shadows.near.w).toBe(displayRadius(giant))
  shadows.update(b,undefined,bodies)
  expect([shadows.near.w,shadows.far.w]).toEqual([0,0])
})

test('two free satellites stay bound, pass through eclipse and repeatedly transit Vesper',()=>{
  const system=twinMoons()
  const [sun,giant,...moons]=system
  for(const key of ['position','velocity'] as const){
    for(let k=0;k<3;k++)expect(system.reduce((a,b)=>a+b.mass*b[key][k],0)).toBeCloseTo(0,9)
  }
  const transits=[0,0],eclipses=[0,0],last=[0,0]
  const min=[Infinity,Infinity],max=[0,0]
  for(let tick=0;tick<120*300;tick++){
    leapfrog(system,1/120)
    if(tick%4)continue
    const axis=sun.position.map((v,k)=>v-giant.position[k])
    const d=Math.hypot(...axis)
    for(const [i,moon] of moons.entries()){
      const p=moon.position.map((v,k)=>v-giant.position[k])
      const r=Math.hypot(...p)
      min[i]=Math.min(min[i],r)
      max[i]=Math.max(max[i],r)
      const z=p.reduce((sum,v,k)=>sum+v*axis[k]/d,0)
      const gap=Math.sqrt(Math.max(0,r*r-z*z))
      const state=gap<displayRadius(giant)-displayRadius(moon)?Math.sign(z):0
      if(state!==last[i]){
        if(state>0)transits[i]++
        if(state<0)eclipses[i]++
        last[i]=state
      }
    }
  }
  for(const i of [0,1]){
    expect(min[i]).toBeGreaterThan(displayRadius(giant)+displayRadius(moons[i]))
    expect(max[i]).toBeLessThan(3.65)
    expect(transits[i]).toBeGreaterThan(9)
    expect(eclipses[i]).toBeGreaterThan(9)
  }
  expect(max[0]+displayRadius(moons[0])).toBeLessThan(min[1]-displayRadius(moons[1]))
})
