import {expect,test} from 'vitest'
import {PracticeTimer} from '../../src/ui/handCheck'

test('hand practice only credits intervals with visible input and pauses on tracking loss',()=>{
  const timer=new PracticeTimer(0)
  timer.update(10,true,8)
  timer.update(110,true,100)
  expect(timer.elapsed).toBe(100)
  for(let t=210;t<15100;t+=100)timer.update(t,false,t)
  expect(timer.paused).toBe(true)
  expect(timer.elapsed).toBe(100)
  timer.update(15110,true,15100)
  expect(timer.paused).toBe(false)
  expect(timer.missing).toBe(0)
  timer.update(15210,true,15200)
  expect(timer.elapsed).toBe(200)
})

test('one detector update per second cannot finish the casual hand trial',()=>{
  const timer=new PracticeTimer(0)
  for(let t=0;t<=60000;t+=1000)timer.update(t,true,t)
  expect(timer.elapsed).toBe(0)
  for(let t=60100;t<=61000;t+=100)timer.update(t,true,60000)
  expect(timer.paused).toBe(true)
  expect(timer.elapsed).toBe(100)
})
