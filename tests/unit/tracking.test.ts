import { expect,test } from 'vitest'
import { Tracker } from '../../src/ui/tracking'
import { chargeMs } from '../../src/simulation/horizon'
import { Sweep,speedLimit } from '../../src/simulation/throw'

function hand(ratio:number,x=.3,curled=false){
  const points=Array.from({length:21},()=>({x,y:.5}))
  points[0].y=.9
  points[5].x-=.1
  points[17].x+=.1
  points[4]={x:x-ratio*.1,y:.3}
  points[8]={x:x+ratio*.1,y:.3}
  if(curled)for(const i of [12,16,20])points[i].y=.7
  return {points}
}
function feed(t:Tracker,time:number,...hands:ReturnType<typeof hand>[]){
  return t.read({time,width:640,height:480,hands})
}
function palm(x:number,closed=false){
  const h=hand(closed ? .12 : .8,x)
  for(const i of [8,12,16,20])h.points[i].y=closed ? .66 : .23
  return h
}
test('a fist needs an open hand, never steals a pinch and cannot recharge after a loss',()=>{
  const t=new Tracker(),open=palm(.4),fist=palm(.4,true)
  expect(feed(t,0,fist)?.fist).toBeUndefined()
  feed(t,50,open)
  expect(feed(t,100,fist)?.fist).toBe('begin')
  expect(feed(t,160,fist)?.fist).toBe('hold')
  feed(t,195)
  expect(feed(t,250,fist)?.fist).toBeUndefined()
  feed(t,300,open)
  feed(t,350,hand(.1,.4))
  expect(feed(t,440,hand(.1,.4))?.action).toBe('start')
  for(let ms=500;ms<1350;ms+=100)expect(feed(t,ms,fist)?.fist).toBeUndefined()
  expect(t.closed).toBe(true)
})
test('irregular detector samples keep brief fists separate from five sustained activations',()=>{
  const tracker=new Tracker()
  let start=-1,activations=0,time=0,frame=0
  function sample(closed:boolean,center:number){
    const signal=feed(tracker,time,palm(center,closed))
    if(!signal?.fist)start=-1
    else if(signal.fist==='begin')start=time
    else if(start>=0&&time-start>=chargeMs){
      start=-1
      activations++
    }
    // Vary sample intervals around those observed on the CPU detector.
    time+=[43,65,80,104,70][frame++%5]
  }
  while(time<60000){
    const x=.5+.2*Math.sin(time/1250)+.003*Math.sin(frame*2.4)
    sample(time%1800<350,x)
  }
  expect(activations).toBe(0)
  for(let i=1;i<=5;i++){
    for(let k=0;k<6;k++)sample(false,.5)
    for(let k=0;k<25;k++)sample(true,.5+.003*Math.sin(k))
    expect(activations).toBe(i)
  }
})

test('steady aim filters jitter, follows sweeps, and keeps ownership across detection order changes',()=>{
  const t=new Tracker()
  expect(feed(t,0,hand(.8))?.x).toBeCloseTo(.7)
  const next=feed(t,33,hand(.8,.8),hand(.8,.304))!
  expect(next.x).toBeGreaterThan(.698)
  expect(feed(t,66,hand(.8,.42))!.x).toBeLessThan(.59)
  expect(feed(t,99,hand(.8,.41),hand(.8,.43))).toBeUndefined()
})

test('two palms wait for a stable baseline, survive detection order changes and stop on crossing or loss',()=>{
  const t=new Tracker()
  const pair=(time:number,d=.15)=>feed(t,time,palm(.5+d),palm(.5-d))?.spread
  expect(pair(0)?.progress).toBe(0)
  expect(pair(140)?.progress).toBeLessThan(1)
  expect(feed(t,250,palm(.35),palm(.65))?.spread?.progress).toBe(1)
  for(let ms=300;ms<=640;ms+=40)pair(ms,.3)
  expect(pair(680,.3)?.factor).toBeCloseTo(2,3)
  expect(pair(720,.04)).toBeUndefined()
  expect(pair(780)?.progress).toBe(0)
  expect(feed(t,820,palm(.45))?.spread).toBeUndefined()
  expect(feed(t,840,palm(.45,true))?.fist).toBeUndefined()
})
test('pinch requires neutral rearming and uninterrupted dwell, release uses onset time',()=>{
  const t=new Tracker()
  const read=(time:number,r:number,fist=false)=>feed(t,time,hand(r,.3,fist))!
  read(0,.7)
  read(30,.1,true)
  read(120,.1)
  expect(read(210,.1).action).toBe('move')
  read(240,.6)
  read(280,.1)
  feed(t,340)
  expect(read(380,.1).action).toBe('move')
  expect(read(465,.1).action).toBe('start')
  expect(read(520,.35).action).toBe('move')
  expect(read(560,.6).releasePending).toBe(true)
  expect(read(625,.6)).toMatchObject({action:'end',time:560})
  expect(read(660,.6).action).toBe('move')
})
test('a real sweep survives finger opening at low sample rates and expires on a stall',()=>{
  for(const dt of [33,50,67,80,100,105.2,147.9]){
    const sweep=new Sweep(true)
    for(let n=0;n<5;n++)sweep.add([n*dt*.02,0,0],n*dt)
    const speed=sweep.velocity(5*dt)[0]
    expect(speed).toBeCloseTo(3.2)
    expect(sweep.velocity(4*dt+200)).toEqual([0,0,0])
    sweep.add([500,0,0],5*dt)
    expect(sweep.velocity(5*dt)[0]).toBeCloseTo(speedLimit)
  }
})

test('a slower open frame preserves the sweep at measured webcam cadence but not after a stall',()=>{
  const sweep=new Sweep(true)
  sweep.add([0,0,0],0)
  sweep.add([2,0,0],105.2)
  expect(sweep.velocity(105.2+147.9)[0]).toBeCloseTo(160*2/105.2)
  expect(sweep.velocity(105.2+179)[0]).toBeLessThan(1.6)
  expect(sweep.velocity(105.2+199)[0]).toBe(0)
  const fast=new Sweep(true)
  fast.add([0,0,0],0)
  fast.add([1,0,0],33)
  expect(fast.velocity(33+121)[0]).toBe(0)
})

test('a stationary hand filters alternating jitter at 13 Hz without delaying a fast sweep',()=>{
  const t=new Tracker()
  let error=0
  feed(t,0,hand(.8,.3))
  for(let i=1;i<=40;i++){
    const p=feed(t,75*i,hand(.8,.3+(i%2 ? .003 : -.003)))!
    if(i>5)error=Math.max(error,Math.abs(p.x-.7))
  }
  expect(error).toBeLessThan(.001)
  expect(feed(t,3075,hand(.8,.42))!.x).toBeLessThan(.585)
})

test('calibration learns a wider pinch without triggering an edit',()=>{
  const t=new Tracker()
  t.calibrate()
  for(const [i,r] of [.8,.29,.29,.8,.33,.33].entries()){
    expect(feed(t,i*90,hand(r))?.action).toBe(i===5?'start':'move')
  }
  expect(t.calibrating).toBe(false)
})
