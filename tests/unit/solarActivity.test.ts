import { expect, test } from 'vitest'
import { solarActivity } from '../../src/render/solarActivity'
import { starRadius, sun } from '../../src/render/shared'

test('plasma starts on the fixed sphere and stays localized to the star',()=>{
  const plasma=solarActivity(42)
  expect(plasma.position.equals(sun)).toBe(true)
  expect(plasma.scale.x).toBe(starRadius)
  expect(plasma.material.depthTest).toBe(true)
  const points=plasma.geometry.getAttribute('position')
  const paths=plasma.geometry.getAttribute('pathData')
  let deviation=0, maxHeight=0, loops=0
  for(let i=0;i<points.count;i++){
    const r=Math.hypot(points.getX(i),points.getY(i),points.getZ(i))
    deviation=Math.max(deviation,Math.abs(1-r))
    maxHeight=Math.max(maxHeight,paths.getX(i))
    loops+=paths.getW(i)
  }
  expect(deviation).toBeLessThan(0.000001)
  expect(maxHeight).toBeLessThan(.12)
  expect(loops).toBeGreaterThan(0)
  expect(loops).toBeLessThan(points.count)
  plasma.geometry.dispose()
  plasma.material.dispose()
})

test('solar sites reproduce with the same seed and change with a different seed',()=>{
  function template(seed:number){
    const plasma=solarActivity(seed)
    const sites=plasma.geometry.getAttribute('position').array.slice(-32*180*3)
    plasma.geometry.dispose()
    plasma.material.dispose()
    return sites
  }
  const a=template(32), b=template(32)
  expect(a.every((v,i)=>v===b[i])).toBe(true)
  function different(other:typeof a){return a.some((v,i)=>v!==other[i])}
  expect(different(template(33))).toBe(true)
})
