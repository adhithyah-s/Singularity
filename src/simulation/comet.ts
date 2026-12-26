import { Vector3 } from 'three'
import type { Body,Vector } from './gravity'

// Start inbound on an inclined ellipse. Integrate from this state using
// the same softened gravity and surface contact tests as the other scenes.
export function cometPassage():Body[]{
  const star:Body={id:0,star:true,mass:100,radius:1.42,position:[0,0,0],velocity:[0,0,0]}
  const comet:Body={id:4,mass:.0004,radius:.004,surfaceRadius:.19,position:[0,0,0],velocity:[0,0,0]}
  const r=9,peri=4.2,apo=17,axis=(peri+apo)/2,mu=star.mass+comet.mass
  const transverse=Math.sqrt(mu*peri*apo/axis)/r
  const radial=-Math.sqrt(mu*(2/r-1/axis)-transverse**2)
  const direction=new Vector3(-1,.26,.31).normalize()
  const tangent=new Vector3(0,-.31,.26).normalize()
  const velocity=tangent.multiplyScalar(transverse).addScaledVector(direction,radial)
  for(const body of [star,comet]){
    const f=body===star?-comet.mass/mu:star.mass/mu
    body.position=direction.clone().multiplyScalar(f*r).toArray() as Vector
    body.velocity=velocity.clone().multiplyScalar(f).toArray() as Vector
  }
  return [star,comet]
}

// A compact visual model of solar heating. Project out radial speed so the
// dust bends against orbital motion while the ion tail stays anti-solar.
export class CometFlow {
  readonly away=new Vector3()
  readonly lag=new Vector3()
  private scratch=new Vector3()
  activity=0
  update(comet:Body,star:Body){
    this.away.fromArray(comet.position).sub(this.scratch.fromArray(star.position))
    const distance=Math.max(.001,this.away.length())
    this.away.divideScalar(distance)
    this.lag.fromArray(star.velocity).sub(this.scratch.fromArray(comet.velocity))
    this.lag.addScaledVector(this.away,-this.away.dot(this.lag)).clampLength(0,5)
    const flux=star.radius*star.radius/(distance*distance)
    this.activity=flux/(flux+.016)
  }
}
