import { expect, test } from 'vitest'
import { Vector3 } from 'three'
import { CameraFollow, EclipseCamera, home, orbit, recenter, reveal, zoom } from '../../src/render/camera'
import { RenderBudget } from '../../src/render/resolution'
import { sun, starRadius } from '../../src/render/shared'

test('camera leaves totality once and lands exactly on the First Light framing', () => {
  const rig=new EclipseCamera()
  const gaps:number[]=[]
  for(let i=0;i<=120;i++){
    const w=rig.frame(reveal(i/120),16/9,sun)
    const p=rig.projectedSun
    expect(p.z).toBeLessThan(0)
    gaps.push(Math.hypot(p.x,p.y)+starRadius/w-rig.radius)
    // A foreground flare and a real star must have the same screen position.
    rig.backdrop.updateMatrixWorld()
    const glow=new Vector3(p.x,p.y,0).project(rig.backdrop)
    const star=sun.clone().project(rig.camera)
    expect(glow.x).toBeCloseTo(star.x,8)
    expect(glow.y).toBeCloseTo(star.y,8)
  }
  expect(gaps[0]).toBeLessThan(-.15)
  expect(gaps[120]).toBeGreaterThan(.15)
  expect(gaps.filter((v,i)=>i && v>0 && gaps[i-1]<=0)).toHaveLength(1)
  expect(rig.inverseDistance).toBeCloseTo(1/21)
  expect(sun.length()).toBeCloseTo(1000)
  expect(starRadius).toEqual(100)
  expect(starRadius/rig.frame(home,16/9,sun)).toBeGreaterThan(2*rig.radius)
  expect(rig.camera.left).toBeCloseTo(-1.47*16/9-.54)
  expect(rig.camera.top).toBeCloseTo(1.4)
})

test('manual input inherits the current composition and stays in bounds', () => {
  const pose=reveal(.43)
  expect(orbit(pose,0,0)).toEqual(pose)
  expect(zoom(pose,1)).toEqual(pose)
  expect(orbit(pose,0,-100).pitch).toBeGreaterThan(-Math.PI/2)
  expect(zoom(pose,100).zoom).toBe(3.2)
  expect(zoom(pose,0).zoom).toBe(.64)
  const start={...pose,yaw:Math.PI*2+.12}
  expect(recenter(start,0).yaw).toBeCloseTo(.12)
  expect(recenter(start,1).zoom).toBe(home.zoom)
  expect(recenter(start,1).approach).toBe(0)
})

test('camera follows the same path at common refresh rates and stops at the target',()=>{
  const poses=[30,60,144].map(hz=>{
    const follow=new CameraFollow()
    const target=zoom(orbit(home,-.5,.3),1.3)
    follow.aim(target)
    let pose=home
    let halfway=pose
    for(let i=1;i<=hz;i++){
      const old=pose
      pose=follow.advance(pose,1000/hz)
      expect(pose.yaw).toBeGreaterThanOrEqual(old.yaw)
      expect(pose.zoom).toBeLessThanOrEqual(target.zoom)
      if(i===hz/6) halfway=pose
    }
    expect(follow.active).toBe(false)
    expect(pose).toEqual(target)
    return halfway
  })
  for(const pose of poses){
    expect(pose.yaw).toBeCloseTo(poses[0].yaw,9)
    expect(pose.zoom).toBeCloseTo(poses[0].zoom,9)
  }
})

test('frame budget responds to persistent load but ignores isolated stalls and pauses',()=>{
  const budget=new RenderBudget()
  const initial=budget.pixels
  for(let i=0;i<60;i++) budget.sample(i*16,true)
  budget.sample(4000,true)
  expect(budget.pixels).toBe(initial)
  for(let i=1;i<=153;i++) budget.sample(4000+i*26,true)
  expect(budget.pixels).toBe(initial)
  budget.sample(4000+154*26,true)
  expect(budget.pixels).toBeLessThan(initial)
  const lower=budget.pixels
  for(let i=1;i<150;i++) budget.sample(8100+i*33,false)
  expect(budget.pixels).toBe(lower)
  for(let i=0;i<1000;i++) budget.sample(14000+i*10,true)
  expect(budget.pixels).toBe(lower)
  budget.sample(24000,true)
  expect(budget.pixels).toBe(initial)
})

test('tracking reserves render headroom and responds to uneven frame pacing even with a fast mean',()=>{
  const b=new RenderBudget()
  let t=1
  b.sample(t,true,'balanced',true,true)
  expect(b.scale).toBeCloseTo(.8)
  for(let i=0;i<330;i++)b.sample(t+=i%10===0?40:10,true,'balanced',true,true)
  expect(b.stage).toBe(3)
  b.sample(++t,true,'balanced',false,true)
  expect(b.scale).toBe(1)
  b.sample(++t,true,'balanced',true,false)
  expect(b.stage).toBe(0)
})

test('quality degrades in order with cooldown, then respects manual selection',()=>{
  const b=new RenderBudget()
  let now=1
  b.sample(now,true)
  for(let stage=1;stage<=5;stage++){
    for(let i=0;i<160;i++)b.sample(now+=25,true)
    expect(b.stage).toBe(stage)
    expect(b.detail).toBe(stage>=3?0:1)
    expect(b.dustFactor).toBe(stage<4?1:stage===4 ? .25:.0625)
    for(let i=0;i<159;i++)b.sample(now+=25,true)
    expect(b.stage).toBe(stage)
  }
  for(let i=0;i<600;i++)b.sample(now+=30,true,'balanced',false)
  expect(b.stage).toBe(0)
  expect(b.quality).toBe('balanced')
})
