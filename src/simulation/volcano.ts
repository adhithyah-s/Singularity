import {Vector3} from 'three'
import {circularSpeed,type Body,type Vector} from './gravity'

// Magnify the visible surface just like the other close-up presets.
// Offsetting both bodies keeps the barycentre stationary.
export function lavaWorld():Body[]{
  const mass=.72,x=-15,z=-5,r=Math.hypot(x,z)
  const speed=circularSpeed(100+mass,r)
  const state=(share:number)=>({
    position:[x*share,0,z*share] as Vector,
    velocity:[speed*z/r*share,0,-speed*x/r*share] as Vector
  })
  return [
    {id:0,star:true,mass:100,radius:1.5,...state(-mass/(100+mass))},
    {id:1,mass,radius:.061,surfaceRadius:1.18,...state(100/(100+mass))}
  ]
}
export const cinderPeriod=15
export const vents=[
  new Vector3(-.93,.38,.07),new Vector3(.86,-.37,.44),
  new Vector3(.12,.76,-.65),new Vector3(-.23,-.72,-.66)
].map(v=>v.normalize())

// Bound two-body arcs in units of the displayed planet radius and sqrt(R³/GM).
// For transverse speed v at launch, the semilatus rectum is v². Place
// anomaly zero at apoapsis and find both intersections with the sphere.
export function flightArc(height:number,speed:number){
  const e=1-speed*speed/(1+height)
  const a=(1+height)/(1+e)
  const edge=Math.acos((1/a-1)/e)
  const half=edge+e*Math.sin(edge)
  return {e,a,half,duration:2*half*a**1.5}
}
