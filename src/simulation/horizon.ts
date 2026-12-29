import type { Body,Vector } from './gravity'

export const chargeMs=650
export const initialHoleMass=720
export const horizonRadius=(mass:number)=>1.38*Math.sqrt(mass/initialHoleMass)

// A reference frame for editing an empty system after the last star is lost.
// It is never inserted into the simulation.
export const origin:Body={id:-1,mass:0,radius:0,position:[0,0,0],velocity:[0,0,0]}
export function primary(bodies:readonly Body[]){
  return bodies.find(b=>b.id===0)??bodies.find(b=>b.hole)??bodies.find(b=>b.star)
    ??bodies.reduce((largest,b)=>b.mass>largest.mass?b:largest,origin)
}
export function labelOffset(bodies:readonly Body[]){return bodies[0]?.id===0?1:0}
