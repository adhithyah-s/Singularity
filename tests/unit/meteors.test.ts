import { expect,test } from 'vitest'
import { entries } from '../../src/simulation/meteors'

test('a repeatable meteor stream descends and burns out above the ground before recycling',()=>{
  const stream=entries(37)
  expect(stream).toEqual(entries(37))
  expect(stream[0]).not.toEqual(entries(99)[0])
  for(const {start,end,period,duration} of stream){
    expect(start.length()).toBeGreaterThan(1.14)
    expect(end.length()).toBeGreaterThan(1.)
    expect(end.length()).toBeLessThan(1.08)
    expect(end.dot(start.clone().sub(end))).toBeGreaterThan(0)
    expect(period).toBeGreaterThan(1.52*duration)
  }
})
