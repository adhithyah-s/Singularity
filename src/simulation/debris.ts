import { ejecta,platesPerWorld } from './crust'
import type { Shatter } from './collisions'
import { accretionDrag,displayRadius,softening,type Body } from './gravity'

export const rocksPerImpact=2*platesPerWorld
export const rockLimit=24*rocksPerImpact
export type Rock=ReturnType<typeof ejecta>[number]

// Secondary particles feel the live bodies' gravity. Keeping them out of
// the pair solver also keeps forecasts independent of the rendering budget.
export class Debris {
  readonly rocks:Rock[]=[]
  epoch=0
  constructor(public seed:number){}
  clear(seed=this.seed){
    this.seed=seed
    this.rocks.length=0
    this.epoch=0
  }
  shatter(e:Shatter,bodies:readonly Body[]=[]){
    const rocks=this.rocks
    if(rocks.length+rocksPerImpact>rockLimit) rocks.splice(0,rocks.length+rocksPerImpact-rockLimit)
    rocks.push(...ejecta(e,this.seed,bodies.filter(b=>b.star).map(b=>b.position)))
  }
  advance(bodies:readonly Body[],end:number){
    let count=0
    // Drift then kick at the new positions (symplectic Euler). A particle
    // born mid-tick travels only for the remaining fraction of that tick.
    particles: for(const rock of this.rocks){
      const dt=end-Math.max(this.epoch,rock.born)
      const p=rock.position,v=rock.velocity
      p[0]+=v[0]*dt
      p[1]+=v[1]*dt
      p[2]+=v[2]*dt
      for(const body of bodies){
        const x=body.position[0]-p[0],y=body.position[1]-p[1],z=body.position[2]-p[2]
        const r2=x*x+y*y+z*z
        const radius=displayRadius(body)
        if(r2<=radius*radius) continue particles
        if(body.hole) accretionDrag(body,rock,0,dt)
        const q=r2+softening*softening
        const pull=dt*body.mass/(q*Math.sqrt(q))
        v[0]+=x*pull
        v[1]+=y*pull
        v[2]+=z*pull
      }
      this.rocks[count++]=rock
    }
    this.rocks.length=count
    this.epoch=end
  }
}
