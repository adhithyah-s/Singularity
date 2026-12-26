import { contactRadius,type Body,type Vector } from './gravity'

type Moving=Pick<Body,'position'|'velocity'>

// Every sample starts from the same snapshot, including motion of the
// center of mass. Scaling back to 1 restores the original data exactly.
export class SystemScale {
  private initial:{body:Moving,position:Vector,velocity:Vector}[]
  private drift:Vector=[0,0,0]
  private floor=.5
  factor=1
  constructor(bodies:Body[],rocks:Moving[],readonly pivot:Vector){
    this.initial=[...bodies,...rocks].map(body=>({body,position:[...body.position],velocity:[...body.velocity]}))
    const total=bodies.reduce((m,b)=>m+b.mass,0)
    for(const [i,a] of bodies.entries()){
      for(let k=0;k<3;k++)this.drift[k]+=a.velocity[k]*a.mass/total
      for(let j=0;j<i;j++){
        const b=bodies[j]
        const distance=Math.hypot(...a.position.map((v,k)=>v-b.position[k]))
        this.floor=Math.max(this.floor,Math.min(1,contactRadius(a,b)*1.001/distance))
      }
    }
  }
  apply(requested:number){
    if(!Number.isFinite(requested))return
    const s=this.factor=Math.max(this.floor,Math.min(3,requested))
    const speed=1/Math.sqrt(s)
    for(const {body,position,velocity} of this.initial){
      for(let k=0;k<3;k++){
        body.position[k]=s===1?position[k]:this.pivot[k]+(position[k]-this.pivot[k])*s
        body.velocity[k]=s===1?velocity[k]:this.drift[k]+(velocity[k]-this.drift[k])*speed
      }
    }
  }
}
