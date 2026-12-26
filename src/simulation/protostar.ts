import type {Body} from './gravity'

export function protostar():Body[]{
  return [{id:4,star:true,mass:72,radius:1.12,position:[0,0,0],velocity:[0,0,0]}]
}

// Radius in stellar radii. Time is in units of sqrt(R³/GM). Integrate
// dr/dt = -drift/sqrt(r) and dθ/dt = r^-1.5. The GPU samples the same
// trajectory at fractional simulation times. Only the faint outer edge is
// replenished, so the particle budget is independent of the run length.
export const diskInner=1.68,diskOuter=11.6,drift=.042
export const transit=(diskOuter**1.5-diskInner**1.5)/(1.5*drift)
export function orbitalClock(star:Body,t:number){
  return t*Math.sqrt(star.mass/star.radius**3)
}
export function grainAt(age:number){
  const radius=(diskOuter**1.5-1.5*drift*age)**(2/3)
  return {radius,angle:Math.log(diskOuter/radius)/drift}
}
export function youngStar(body:Body){
  return body.id===4&&!!body.star&&!body.neutron
}
