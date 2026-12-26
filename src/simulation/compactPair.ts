import {circularSpeed,type Body} from './gravity'

// Keep the centre of mass at rest. Both presets run through the same
// fixed-step integrator and allow the user to disturb the initial orbit.
export function compactPair(decay=false):Body[]{
  const distance=decay?3.4:5.6,total=72
  const speed=circularSpeed(total,distance)
  return [39,33].map((mass,i)=>{
    const f=i?-39/total:33/total
    return {id:4+i,star:true,neutron:true,mass,radius:i?.34:.38,
      ...(decay?{inspiral:true}:{}),
      position:[distance*f,0,0],
      velocity:[0,.28*speed*f,-.96*speed*f]}
  })
}
