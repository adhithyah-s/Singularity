import { contactRadius,displayRadius,kick,type Body,type Vector } from './gravity'
import { horizonRadius } from './horizon'

type Contact={
  time:number
  position:Vector
  velocity:Vector
  normal:Vector
  shear:Vector
  energy:number
  radius:number
  contact:Vector
}
type Parent={mass:number,radius:number,position:Vector}
export type Shatter=Contact & {kind:'shatter',planets:[number,number],mass:number,parents:[Parent,Parent]}
export type Capture=Contact & {
  kind:'capture',survivor:number,absorbed:number,absorbedStar:boolean,
  incomingMass:number,incomingVelocity:Vector,approach?:Vector[]
}
export type Impact=Shatter | Capture | (Contact & {
  kind:'merge',survivor:number,absorbed:number,survivorStar:true,absorbedStar:boolean,kilonova?:boolean
})

// During the drift of a kick–drift–kick step the relative velocity is
// constant. Solve |r + v t|² = (Ra + Rb)² using the stable smaller root.
export function contactTime(a:Body,b:Body){
  const x=b.position[0]-a.position[0],y=b.position[1]-a.position[1],z=b.position[2]-a.position[2]
  const r=contactRadius(a,b)
  const c=x*x+y*y+z*z-r*r
  if(c<=0) return 0
  const u=b.velocity[0]-a.velocity[0],v=b.velocity[1]-a.velocity[1],w=b.velocity[2]-a.velocity[2]
  const approach=-(x*u+y*v+z*w)
  if(approach<=0) return Infinity
  const d=approach*approach-(u*u+v*v+w*w)*c
  return d<0?Infinity:c/(approach+Math.sqrt(d))
}

function drift(bodies:Body[],dt:number){
  for(const body of bodies){
    for(let k=0;k<3;k++) body.position[k]+=body.velocity[k]*dt
  }
}

function resolve(a:Body,b:Body,time:number):Impact{
  const mass=a.mass+b.mass
  const contact:Vector=[...a.position]
  const position:Vector=[0,0,0],velocity:Vector=[0,0,0]
  const normal:Vector=[0,0,0]
  const shear:Vector=[0,0,0]
  let relative2=0
  for(let k=0;k<3;k++){
    normal[k]=b.position[k]-a.position[k]
    shear[k]=b.velocity[k]-a.velocity[k]
    relative2+=shear[k]**2
    position[k]=(a.mass*a.position[k]+b.mass*b.position[k])/mass
    velocity[k]=(a.mass*a.velocity[k]+b.mass*b.velocity[k])/mass
  }
  const separation=Math.hypot(...normal)
  if(separation>0) for(let k=0;k<3;k++) normal[k]/=separation
  else normal[0]=1
  // Tangential fraction of the incoming velocity drives asymmetric ejecta.
  const radial=shear[0]*normal[0]+shear[1]*normal[1]+shear[2]*normal[2]
  for(let k=0;k<3;k++) shear[k]=(shear[k]-normal[k]*radial)/Math.max(1e-9,Math.sqrt(relative2))
  const ra=displayRadius(a),rb=displayRadius(b)
  for(let k=0;k<3;k++) contact[k]+=normal[k]*ra
  const energy=.5*(a.mass*b.mass/mass)*relative2
  const state={time,position,velocity,normal,shear,energy,contact}
  if(a.hole){
    const incomingVelocity=b.velocity.map((v,i)=>v-a.velocity[i]) as Vector
    a.mass=mass
    a.radius=horizonRadius(mass)
    a.position=[...position]
    a.velocity=[...velocity]
    return {...state,kind:'capture',survivor:a.id,absorbed:b.id,absorbedStar:!!b.star,
      incomingMass:b.mass,incomingVelocity,radius:a.radius}
  }
  if(!a.star){
    return {...state,kind:'shatter',planets:[a.id,b.id],mass,radius:Math.cbrt(ra**3+rb**3),
      parents:[{mass:a.mass,radius:ra,position:[...a.position]},{mass:b.mass,radius:rb,position:[...b.position]}]}
  }
  a.position=[...position]
  a.velocity=[...velocity]
  a.mass=mass
  const kilonova=!!(a.neutron&&b.neutron)
  if(b.star)delete a.inspiral
  // Accreting a planet keeps the compact core. A stellar merger with a
  // normal companion instead uses the ordinary merged-star treatment.
  if(a.neutron&&b.star&&!b.neutron)delete a.neutron
  if(!a.neutron||b.star)a.radius=Math.cbrt(a.radius**3+b.radius**3)
  return {...state,kind:'merge',survivor:a.id,absorbed:b.id,survivorStar:true,absorbedStar:!!b.star,radius:a.radius,
    ...(kilonova?{kilonova:true}:{})}
}

// Resolve the earliest pair, then rescan the remaining drift. Each hit
// removes at least one body, bounding even simultaneous contact chains.
export function collisionStep(bodies:Body[],dt:number,start:number,onImpact:(event:Impact)=>void){
  kick(bodies,dt/2)
  let left=dt
  for(;;){
    let first=left,keep=-1,lose=-1
    for(let i=0;i<bodies.length;i++){
      for(let j=i+1;j<bodies.length;j++){
        const t=contactTime(bodies[i],bodies[j])
        if(t>first||(t===first&&keep>=0)) continue
        first=t
        const a=bodies[i],b=bodies[j]
        // Stars always absorb planets. Keep the Sun's identity in a binary.
        const retain=a.hole||b.hole?!!a.hole:!!a.star!==!!b.star?!!a.star:
          a.id===0||(b.id!==0&&(a.mass>b.mass||(a.mass===b.mass&&a.id<b.id)))
        keep=retain?i:j
        lose=retain?j:i
      }
    }
    drift(bodies,first)
    if(keep<0) break
    left-=first
    const event=resolve(bodies[keep],bodies[lose],start+(dt-left))
    if(event.kind==='shatter'){
      bodies.splice(Math.max(keep,lose),1)
      bodies.splice(Math.min(keep,lose),1)
    }else bodies.splice(lose,1)
    onImpact(event)
  }
  kick(bodies,dt/2)
}
