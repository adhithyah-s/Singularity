import { MathUtils,Vector3 } from 'three'
import { seeded } from './shared'

// Display-space mineral, mid-orbit and frost colors. Choose one family per
// planet and move continuously along its gradient with star distance.
const families=[
  [0x95431c,0xb57653,0xffe1bd],
  [0xab2910,0x537c93,0x9ce5ff],
  [0xc25214,0xbc716b,0xffc7d9],
  [0x42271f,0x467f79,0x9bf4da],
  [0xe57a23,0x8b6ba3,0xd5c6ff],
  [0x713b29,0xbc9758,0xffefaa],
  [0x52352b,0x637fa5,0xc2d4ff],
  [0x281b19,0xaa8377,0xffefe8]
].map(row=>row.map(rgb=>new Vector3(rgb>>16,(rgb>>8)&255,rgb&255).multiplyScalar(1/255)))

export class PlanetPalette {
  readonly pigment=new Vector3()
  readonly detail=new Vector3()
  private lastId=-1
  private family=families[0]
  private brightness=1
  private offset=0
  constructor(private seed:number){}

  update(id:number,distance:number,seed=this.seed){
    if(id!==this.lastId||seed!==this.seed){
      this.seed=seed
      this.lastId=id
      const random=seeded(this.seed^Math.imul(id,0x9e3779b1))
      // Shuffle each group of eight once per ID change. Reconstructing the
      // order from the seed keeps colors stable when a mesh is reused.
      const index=Math.max(0,id-4)
      const group=Math.floor(index/families.length)
      const shuffle=seeded(this.seed^Math.imul(group+1,0x85ebca6b))
      const order=families.slice()
      for(let i=order.length-1;i>0;i--){
        const j=Math.floor(shuffle()*(i+1))
        const swap=order[i]
        order[i]=order[j]
        order[j]=swap
      }
      this.family=order[index%order.length]
      this.detail.set(random(),random(),random())
      this.offset=(random()-.5)*2.6
      this.brightness=.9+random()*.17
    }
    const d=distance+this.offset
    this.pigment.copy(this.family[0]).lerp(this.family[1],MathUtils.smoothstep(d,6,16))
      .lerp(this.family[2],MathUtils.smoothstep(d,13,28)).multiplyScalar(this.brightness)
    return MathUtils.smoothstep(d,5,26)
  }
}
