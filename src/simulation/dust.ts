import { seeded } from '../core/seed'
import type { Body } from './gravity'

export const side=256
export const balancedCount=side*side
export const fallbackCount=128*128
export const dustCounts={eco:fallbackCount,balanced:balancedCount,high:512*512,cinematic:1024*1024}
export type Quality=keyof typeof dustCounts

// One massless tracer per texel. The spare channels carry intensity
// and orbital frequency so the same distribution can run analytically.
export function dustSeeds(seed:number,hosts:readonly Body[],galaxy=false,count=balancedCount){
  const rand=seeded(seed^0xa18b532)
  const positions=new Float32Array(count*4),velocities=new Float32Array(count*4)
  const colors=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    const small=galaxy&&hosts.length>1&&i%4===0
    const host=hosts[Number(small)]
    const lane=rand()
    let phase=rand()*Math.PI*2
    let radius=host.hole?host.radius*(3.5+rand()*8):
      Math.max(host.radius*1.65,1.7)+(lane<.62?8.9+rand()*1.9:3+rand()*20)
    let inclination=.065+(rand()+rand()-1)*.033
    let bright=.009+.096*rand()**6
    const hue=rand()
    const rgb=3*i,offset=4*i
    if(galaxy){
      const band=Math.floor(rand()*9)
      const fraction=(band+rand()+rand()*.35)/9.35
      radius=.78+fraction*(small?6.2:13.6)
      inclination=(small?-.42:.09)+.065*Math.sin(band*.8)+(rand()+rand()-1)*.077
      if(lane<.52)phase=(i%3)*Math.PI*2/3+Math.log(radius)*2.24+(rand()+rand()-1)*.63
      const hot=rand()>.82
      bright=(.038+.32*rand()**7)*(.9+.4*(1-fraction))
      colors[rgb]=hot ? 1 : small ? .93 : .28+.43*hue
      colors[rgb+1]=hot ? .44 : small ? .64 : .52+.33*hue
      colors[rgb+2]=hot ? .17 : small ? .4 : 1
    }else{
      colors[rgb]=.43+.55*hue
      colors[rgb+1]=.68+.17*hue
      colors[rgb+2]=1-.4*hue
    }
    const speed=Math.sqrt(host.mass/radius)*(1+.018*(rand()-.5))
    const c=Math.cos(phase),s=Math.sin(phase),cy=Math.cos(inclination),sy=Math.sin(inclination)
    const [x,y,z]=host.position,[u,v,w]=host.velocity
    // Write directly into the upload buffers. The largest preset otherwise
    // allocates several million temporary arrays on every restart.
    positions[offset]=x+radius*c
    positions[offset+1]=y+radius*s*sy
    positions[offset+2]=z-radius*s*cy
    positions[offset+3]=bright
    velocities[offset]=u-speed*s
    velocities[offset+1]=v+speed*c*sy
    velocities[offset+2]=w-speed*c*cy
    velocities[offset+3]=speed/radius
  }
  return {positions,velocities,colors}
}
