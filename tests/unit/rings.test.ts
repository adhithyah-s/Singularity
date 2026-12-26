import { expect,test } from 'vitest'
import { ringProfile } from '../../src/render/rings'

test('ice lanes, shadow gaps and edges have stable optical depths',()=>{
  const data=ringProfile()
  expect(data).toEqual(ringProfile())
  const depth=(r:number)=>data[4*Math.floor((r-1)/3*data.length/4)+3]/255
  for(const r of [1.67,1.769,1.975,2.18,2.293])expect(depth(r)).toBeLessThan(.23)
  for(const r of [1.5,1.71,1.8,2.05,2.24])expect(depth(r)).toBeGreaterThan(.19)
  for(const r of [1,1.21,3.85])expect(depth(r)).toBe(0)
})
