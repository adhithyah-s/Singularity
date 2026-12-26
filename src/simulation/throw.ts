import type { Body,Vector } from './gravity'
import { orbitVelocity } from './placement'

export const speedLimit=9
export const throwThreshold=.65

// Camera samples arrive less often than pointer events. Keep enough history
// for two recent samples even when the detector is running at 7–10 Hz.
export class Sweep {
  constructor(private readonly hand=false){}
  private cadence=0
  private get windowMs(){return this.hand?180:120}
  private points:{p:Vector,t:number}[]=[]
  add(p:Vector,t:number){
    const a=this.points
    if(a.length&&a[a.length-1].t===t) a.pop()
    if(this.hand&&a.length){
      const dt=t-a[a.length-1].t
      if(dt>0&&dt<200)this.cadence=this.cadence ? .65*this.cadence+.35*dt : dt
    }
    a.push({p:[...p],t})
    while(a.length>1&&a[0].t<t-this.windowMs) a.shift()
  }
  velocity(now:number):Vector{
    const a=this.points
    const v:Vector=[0,0,0]
    if(a.length<2)return v
    const windowMs=this.windowMs
    const last=a[a.length-1].t
    const elapsed=Math.max(0,now-last)
    // Allow one normal camera interval plus jitter. A stalled gesture must
    // expire within the same 200 ms budget as the hand tracker.
    const expires=this.hand?Math.max(120,Math.min(200,this.cadence*1.45+40)):120
    if(elapsed>=expires)return v
    // The first open frame supplies a release timestamp, never a new aim.
    // Estimate from the final closed samples without inventing a stationary
    // sample at release. Fade a stale estimate before it can launch a body.
    const end=this.hand?last:now
    let weight=0
    for(let i=1;i<a.length;i++){
      const dt=a[i].t-a[i-1].t
      if(dt<=0||a[i-1].t<end-windowMs) continue
      const w=1-(end-a[i].t)/windowMs
      for(let k=0;k<3;k++) v[k]+=(a[i].p[k]-a[i-1].p[k])*w
      weight+=dt*w
    }
    const strength=160/Math.max(12,weight+(this.hand?0:elapsed))
    const fade=this.hand?Math.min(1,(expires-elapsed)/40):1
    const scale=fade*Math.min(strength,speedLimit/Math.max(1e-12,Math.hypot(...v)))
    return [v[0]*scale,v[1]*scale,v[2]*scale]
  }
}

export function launch(star:Body,body:Body,velocity:Vector,assist:boolean){
  const assisted=assist&&Math.hypot(...velocity)<throwThreshold
  body.velocity=assisted?orbitVelocity(star,body):velocity
  return assisted
}
