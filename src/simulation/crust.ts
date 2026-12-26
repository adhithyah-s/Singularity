import type { Vector } from './gravity'
import type { Shatter } from './collisions'
import { seeded } from '../core/seed'

export type Plate={
  corners:Vector[]
  axis:Vector
  fraction:number
}
export const platesPerWorld=64
const dot=(a:Vector,b:Vector)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function unit(v:Vector):Vector{
  const s=1/Math.hypot(...v)
  return [v[0]*s,v[1]*s,v[2]*s]
}
function volume(a:Vector,b:Vector,c:Vector){
  return Math.abs(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))
}

// Two 4x4 caps and four 4x2 sides share a single perturbed lattice.
// Project it onto a sphere, rotating the whole cut independently per world.
export function splitCrust(seed:number){
  const random=seeded(seed)
  const yaw=random()*Math.PI*2,pitch=random()*Math.PI
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch)
  const lattice=new Map<number,Vector>()
  const plates:Plate[]=[]
  let total=0
  function vertex(x:number,y:number,z:number):Vector{
    const key=x+8*y+64*z
    const cached=lattice.get(key)
    if(cached)return cached
    const a=x+.48*(random()-.5),b=y+.48*(random()-.5),d=z+.48*(random()-.5)
    const h=a*s+d*c
    const p=unit([a*c-d*s,b*u-h*v,h*u+b*v])
    lattice.set(key,p)
    return p
  }
  function face(nx:number,ny:number,at:(x:number,y:number)=>Vector){
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const x=i*4/nx-2,y=j*4/ny-2
      const corners=[at(x,y),at(x+4/nx,y),at(x+4/nx,y+4/ny),at(x,y+4/ny)]
      const axis=unit(corners.reduce<Vector>((a,p)=>[a[0]+p[0],a[1]+p[1],a[2]+p[2]],[0,0,0]))
      let fraction=0
      for(let k=0;k<4;k++)fraction+=volume(axis,corners[k],corners[(k+1)%4])
      total+=fraction
      plates.push({corners,axis,fraction})
    }
  }
  for(const sign of [-1,1]){
    face(4,4,(x,y)=>vertex(x,sign*2,y*sign))
    face(4,2,(x,y)=>vertex(x,y,sign*2))
    face(4,2,(x,y)=>vertex(sign*2,y,x))
  }
  for(const plate of plates)plate.fraction/=total
  return plates
}

// Reduced-mass energy per unit debris mass controls the expansion speed.
// Keep a small breakup floor for contact at rest in the sandbox.
export function breakupSpeed(e:Shatter){
  return Math.min(4.5,Math.hypot(.34,Math.sqrt(1.3*e.energy/e.mass)))
}

export function ejecta(e:Shatter,seed:number,stars:readonly Vector[]=[]){
  const speed=breakupSpeed(e)
  const heat=1-Math.exp(-speed*.72)
  const rocks=[]
  const drift:Vector=[0,0,0]
  const normal=e.normal
  for(const side of [0,1]){
    const parent=e.parents[side],sign=side===0?1:-1
    // Beyond 32 units the palette is already at its coldest extreme.
    let distance=32
    for(const p of stars){
      const [x,y,z]=parent.position
      distance=Math.min(distance,Math.hypot(x-p[0],y-p[1],z-p[2]))
    }
    const hash=seed^Math.imul(e.planets[side],0x9e3779b1)
    const rand=seeded(hash^0x58cbe)
    const center:Vector=[0,0,0]
    const plates=splitCrust(hash)
    for(const {axis,fraction} of plates){
      for(let k=0;k<3;k++)center[k]+=axis[k]*fraction
    }
    for(const {axis,corners,fraction} of plates){
      const variation=rand()
      const mass=parent.mass*fraction,radius=parent.radius*Math.cbrt(fraction)
      const facing=dot(axis,normal)*sign
      const proximity=.5+.5*facing
      const intensity=.33+.43*heat+.24*proximity
      const position:Vector=[0,0,0],velocity:Vector=[0,0,0],offset:Vector=[0,0,0]
      const kick=(.42+rand()**2*1.7)*(.7+proximity)*Math.pow(1/(fraction*platesPerWorld),.22)
      for(let k=0;k<3;k++){
        offset[k]=.75*(axis[k]-center[k])
        position[k]=parent.position[k]+offset[k]*parent.radius
        // A compressed sheet at contact, two receding backs and a shear
        // component in opposite directions for off-centre impacts.
        velocity[k]=kick*(axis[k]-.72*facing*sign*normal[k]+.32*(rand()-.5))
          -sign*(.16*normal[k]+.91*e.shear[k])
        drift[k]+=velocity[k]*mass
      }
      rocks.push({position,velocity,mass,radius,born:e.time,variation,offset,corners,
        source:e.planets[side],distance,size:parent.radius,intensity,proximity})
    }
  }
  let sum=0
  for(const rock of rocks){
    for(let k=0;k<3;k++)rock.velocity[k]-=drift[k]/e.mass
    sum+=rock.mass*dot(rock.velocity,rock.velocity)
  }
  const factor=speed*Math.sqrt(e.mass/sum)
  for(const rock of rocks){
    for(let k=0;k<3;k++)rock.velocity[k]=e.velocity[k]+factor*rock.velocity[k]
  }
  return rocks
}
