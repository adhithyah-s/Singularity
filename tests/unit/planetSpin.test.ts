import { expect,test } from 'vitest'
import { Vector3 } from 'three'
import { PlanetSpin,ringTilt } from '../../src/render/planetSpin'
import { PlanetPalette } from '../../src/render/planetPalette'

test('a reused slot adopts the correct pole and longitude after a seed change',()=>{
  const palette=new PlanetPalette(42)
  const spin=new PlanetSpin()
  palette.update(6,12,42)
  spin.update(6,18,palette.detail)
  const start=spin.frame.clone()
  palette.update(6,12,73)
  spin.update(6,18,palette.detail)
  const fresh=new PlanetSpin()
  fresh.update(6,18,palette.detail)
  expect(spin.frame.equals(start)).toBe(false)
  expect(spin.frame.equals(fresh.frame)).toBe(true)
  palette.update(6,30,42)
  spin.update(6,18,palette.detail)
  expect(spin.frame.equals(start)).toBe(true)
})

test('each planet turns around a fixed pole without moving its lighting or rings',()=>{
  const spin=new PlanetSpin()
  const variation=new Vector3(.21,.72,.42)
  const pole=new Vector3(0,1,0)
  const landmark=new Vector3(0,0,1)
  for(const [id,period] of [[1,15],[2,18],[3,11],[6,12+9*variation.z]]){
    spin.update(id,0,variation)
    const start=spin.frame.clone().transpose()
    const axis=pole.clone().applyMatrix3(start)
    const spot=landmark.clone().applyMatrix3(start)
    if(id===2)expect(axis.distanceTo(new Vector3(0,0,1).applyEuler(ringTilt))).toBeLessThan(1e-12)
    spin.update(id,period/4,variation)
    expect(axis.clone().applyMatrix3(spin.frame).distanceTo(pole)).toBeLessThan(1e-12)
    expect(spot.clone().applyMatrix3(spin.frame).x).toBeCloseTo(-1,12)
    spin.update(id,period*10000,variation)
    expect(spot.applyMatrix3(spin.frame).distanceTo(landmark)).toBeLessThan(1e-10)
  }
})

test('a new planet keeps the same longitude across preview, release, slot reuse and reset',()=>{
  const detail=new Vector3(.82,.26,.73)
  const a=new PlanetSpin(),b=new PlanetSpin()
  a.update(9,0,detail)
  const initial=a.frame.clone()
  a.update(9,7.27,detail)
  expect(a.frame.equals(initial)).toBe(false)
  b.update(2,7)
  b.update(9,7.27,detail)
  expect(a.frame.equals(b.frame)).toBe(true)
  a.update(9,0,detail)
  expect(a.frame.equals(initial)).toBe(true)
})
