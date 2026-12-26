import { expect, test } from 'vitest'
import { InstancedMesh, Matrix4 } from 'three'
import { ringOrbit } from '../../src/render/ringMotion'

test('inner ice gains on outer ice and the orbits retain radius over a long run',()=>{
  const belt=new InstancedMesh(undefined,undefined,2)
  belt.setMatrixAt(0,new Matrix4().makeTranslation(2.5,0,.04))
  belt.setMatrixAt(1,new Matrix4().makeTranslation(3,0,-.03))
  const update=ringOrbit(belt)
  const data=belt.instanceMatrix.array
  update(4)
  expect(Math.atan2(data[13],data[12])).toBeGreaterThan(Math.atan2(data[29],data[28]))
  update(18)
  expect(data[28]).toBeCloseTo(0)
  expect(data[29]).toBeCloseTo(3)
  update(72*10000+18)
  expect(Math.hypot(data[12],data[13])).toBeCloseTo(2.5,5)
  expect(data[14]).toBeCloseTo(.04)
  expect(data[29]).toBeCloseTo(3)
  belt.dispose()
})
