import { Vector4 } from 'three'
import { displayRadius,type Body } from '../simulation/gravity'

// Keep two eclipses per receiver. Cull against the entire visible surface,
// then prefer the largest apparent bodies. No per-frame arrays or textures.
export class EclipseCasters {
  readonly near=new Vector4(0,0,0,0)
  readonly far=new Vector4(0,0,0,0)

  update(target:Body,source:Body|undefined,bodies:readonly Body[],held=-1,draft?:Body|null){
    this.near.w=this.far.w=0
    if(!source)return
    const [x,y,z]=target.position
    const dx=source.position[0]-x,dy=source.position[1]-y,dz=source.position[2]-z
    const distance=Math.hypot(dx,dy,dz)
    if(distance<=source.radius)return
    let best=0,next=0
    for(let i=0;i<bodies.length;i++){
      const body=i===held&&draft?draft:bodies[i]
      if(body.id===target.id||body.star||body.hole)continue
      const [a,b,c]=body.position
      const u=a-x,v=b-y,w=c-z
      const along=(u*dx+v*dy+w*dz)/distance
      if(along<=0||along>=distance)continue
      const radius=displayRadius(body)
      const reach=radius+displayRadius(target)+along*source.radius/distance
      if(u*u+v*v+w*w-along*along>reach*reach)continue
      const size=radius/along
      if(size>best){
        this.far.copy(this.near)
        next=best
        this.near.set(a,b,c,radius)
        best=size
      }else if(size>next){
        this.far.set(a,b,c,radius)
        next=size
      }
    }
  }
}
