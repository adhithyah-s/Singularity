import { MathUtils,Vector3 } from 'three'
import type { Body } from '../simulation/gravity'
import { primary } from '../simulation/horizon'

// Follow the stellar barycenter, ignoring escaping satellites. After solar
// capture the hole takes priority. With only planets, follow the largest.
export class Overview {
  private position=new Vector3()
  private desired=new Vector3()
  private offset=new Vector3()
  private previousTime=-1
  private previousHost=-1
  private previousCount=0
  private start=0

  reset(){this.previousTime=-1}

  update(states:readonly Body[],time:number,host=primary(states)){
    const desired=this.desired.fromArray(host.position)
    let count=1
    if(host.star){
      let mass=host.mass
      for(const body of states){
        if(body===host||(!body.star&&!body.hole))continue
        mass+=body.mass
        count++
        const fraction=body.mass/mass
        desired.x+=(body.position[0]-desired.x)*fraction
        desired.y+=(body.position[1]-desired.y)*fraction
        desired.z+=(body.position[2]-desired.z)*fraction
      }
    }
    // Smooth only the handoff. Filtering the moving position itself leaves
    // a speed-dependent lag, especially after a high-speed impact.
    if(this.previousTime<0||time<this.previousTime){
      this.offset.setScalar(0)
    }else if(host.id!==this.previousHost||count!==this.previousCount){
      this.offset.subVectors(this.position,desired)
      this.start=time
    }
    this.previousTime=time
    this.previousHost=host.id
    this.previousCount=count
    const fade=1-MathUtils.smootherstep(time-this.start,0,1.1)
    return this.position.copy(desired).addScaledVector(this.offset,fade)
  }
}
