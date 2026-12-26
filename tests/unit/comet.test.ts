import {expect,test} from 'vitest'
import {CometFlow,cometPassage} from '../../src/simulation/comet'
import {leapfrog} from '../../src/simulation/gravity'

test('Aster survives repeated close passages and both tails respond to its orbit',()=>{
  const bodies=cometPassage()
  const [sun,comet]=bodies
  const flow=new CometFlow()
  let minimum=Infinity,maximum=0,hot=0,cold=1,passes=0,inward=false,prior=0
  for(let i=0;i<120*70;i++){
    leapfrog(bodies,1/120)
    flow.update(comet,sun)
    const r=Math.hypot(...comet.position.map((v,k)=>v-sun.position[k]))
    if(i%240===0){
      expect(flow.away.length()).toBeCloseTo(1,10)
      expect(flow.lag.dot(flow.away)).toBeCloseTo(0,10)
      expect(flow.lag.length()).toBeGreaterThan(1)
    }
    if(inward&&r>prior)passes++
    inward=r<prior
    prior=r
    if(r<minimum){minimum=r;hot=flow.activity}
    if(r>maximum){maximum=r;cold=flow.activity}
  }
  expect(passes).toBeGreaterThanOrEqual(3)
  expect(minimum).toBeCloseTo(4.2,1)
  expect(maximum).toBeCloseTo(17,1)
  expect(hot).toBeGreaterThan(cold*2)
})
