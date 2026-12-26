import type { Body,Vector } from './gravity'

export type Supernova={
  id:number,time:number,position:Vector,velocity:Vector,radius:number,ejected:number
}
export const shellLife=12

// A user-triggered, scaled mass-loss experiment. Isotropic ejecta carry
// their share of the original momentum, so the core gets no extra kick.
export function collapse(star:Body,time:number):Supernova{
  const original=star.mass
  const radius=star.radius
  star.mass=original*.38
  star.radius=Math.min(radius*.42,.24*Math.cbrt(star.mass/38))
  star.neutron=true
  return {id:star.id,time,position:[...star.position],velocity:[...star.velocity],radius,ejected:original-star.mass}
}
