import { circularSpeed,type Body } from './gravity'
import type { Vector4 } from 'three'

// Pick a phase of a circular orbit for the opening light. Both bodies move
// around the barycentre, with no special forces once the scene is running.
export function weatherGiant(x:number,z:number):Body[]{
  const mass=1.6,total=100+mass,r=Math.hypot(x,z)
  const speed=circularSpeed(total,r)
  const state=(fraction:number)=>({
    position:[x*fraction,0,z*fraction] as Body['position'],
    velocity:[z*speed/r*fraction,0,-x*speed/r*fraction] as Body['velocity']
  })
  return [
    {id:0,star:true,mass:100,radius:1.5,...state(-mass/total)},
    {id:3,mass,radius:.12,surfaceRadius:1.32,...state(100/total)}
  ]
}

// One local discharge at a time. The cell stays fixed in planet coordinates
// through the rise and decay, including a pause or graphics restart.
export function lightning(out:Vector4,t:number,reduced:boolean){
  const cycle=Math.floor(t/1.36)
  const age=t-cycle*1.36-.17*(1-Math.cos(cycle*5.2))
  if(reduced||age<=0||age>=.78)return out.set(0,0,0,0)
  const longitude=.21+cycle*1.49+.26*Math.sin(4.73*cycle)
  const y=.08+.38*Math.sin(1.82*cycle)
  const radius=Math.sqrt(1-y*y)
  const power=Math.sin(Math.min(1,age/.14)*Math.PI/2)**2
    *Math.exp(-Math.max(0,age-.14)*5.8)*Math.min(1,(.78-age)*9)
  return out.set(Math.sin(longitude)*radius,y,Math.cos(longitude)*radius,power)
}
