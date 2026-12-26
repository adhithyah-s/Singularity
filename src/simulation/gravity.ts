export type Vector=[number,number,number]
export type Body={
  id:number
  star?:boolean
  neutron?:boolean
  inspiral?:boolean
  hole?:boolean
  mass:number
  radius:number
  // Magnified system-view surface. Unscaled physics fixtures use radius.
  surfaceRadius?:number
  position:Vector
  velocity:Vector
}

export function displayRadius(body:Body){return body.surfaceRadius??body.radius}

// A black hole captures the center of an incoming body at the shadow.
// Other collisions occur when the two visible surfaces meet.
export function contactRadius(a:Body,b:Body){
  return a.hole?a.radius:b.hole?b.radius:displayRadius(a)+displayRadius(b)
}

export const softening=.05

// Scaled accretion model. Gas drag drains tangential motion from bound
// pairs, tapering with distance and going to zero at escape speed. Apply
// equal and opposite impulses so the system's center of mass keeps moving.
// Debris uses zero inertial mass here to retain its one-way coupling.
const dragRate=.3
const dragDistance=14
export function accretionDrag(hole:Body,body:Pick<Body,'position'|'velocity'>,mass:number,dt:number){
  const x=body.position[0]-hole.position[0],y=body.position[1]-hole.position[1],z=body.position[2]-hole.position[2]
  const r2=x*x+y*y+z*z
  if(r2<=hole.radius*hole.radius) return
  const u=body.velocity[0]-hole.velocity[0],v=body.velocity[1]-hole.velocity[1],w=body.velocity[2]-hole.velocity[2]
  const total=hole.mass+mass
  const escape2=2*total/Math.sqrt(r2+softening*softening)
  const bound=Math.min(1,4*(1-(u*u+v*v+w*w)/escape2))
  if(bound<=0) return
  const fraction=-Math.expm1(-dragRate*bound*dt/(1+r2/(dragDistance*dragDistance)))
  const radial=(x*u+y*v+z*w)/r2
  const tx=u-radial*x,ty=v-radial*y,tz=w-radial*z
  const recoil=fraction*mass/total,brake=fraction*hole.mass/total
  hole.velocity[0]+=tx*recoil
  hole.velocity[1]+=ty*recoil
  hole.velocity[2]+=tz*recoil
  body.velocity[0]-=tx*brake
  body.velocity[1]-=ty*brake
  body.velocity[2]-=tz*brake
}

// G = 1. Use the same softened potential in the solver and the energy check.
export function kick(bodies:Body[],dt:number){
  for(let i=0;i<bodies.length;i++){
    const a=bodies[i]
    for(let j=i+1;j<bodies.length;j++){
      const b=bodies[j]
      if(a.hole) accretionDrag(a,b,b.mass,dt)
      else if(b.hole) accretionDrag(b,a,a.mass,dt)
      const x=b.position[0]-a.position[0]
      const y=b.position[1]-a.position[1]
      const z=b.position[2]-a.position[2]
      const r2=x*x+y*y+z*z+softening*softening
      // Accelerated orbital energy loss for the Kilonova pair only.
      // Damp bound relative motion with an inverse-fourth-power rate,
      // capped near contact. Equal and opposite impulses conserve momentum.
      if(a.inspiral&&b.inspiral&&a.neutron&&b.neutron){
        const u=b.velocity[0]-a.velocity[0],v=b.velocity[1]-a.velocity[1],w=b.velocity[2]-a.velocity[2]
        const total=a.mass+b.mass
        if(u*u+v*v+w*w<2*total/Math.sqrt(r2)){
          const loss=-Math.expm1(-dt*Math.min(1.4,5.6/(r2*r2)))/total
          for(let k=0;k<3;k++){
            const delta=(b.velocity[k]-a.velocity[k])*loss
            a.velocity[k]+=b.mass*delta
            b.velocity[k]-=a.mass*delta
          }
        }
      }
      const scale=dt/(r2*Math.sqrt(r2))
      const f=scale*b.mass, g=scale*a.mass
      a.velocity[0]+=x*f
      a.velocity[1]+=y*f
      a.velocity[2]+=z*f
      b.velocity[0]-=x*g
      b.velocity[1]-=y*g
      b.velocity[2]-=z*g
    }
  }
}

export function leapfrog(bodies:Body[],dt:number){
  kick(bodies,dt/2)
  for(const body of bodies){
    for(let axis=0;axis<3;axis++) body.position[axis]+=body.velocity[axis]*dt
  }
  kick(bodies,dt/2)
}

export function circularSpeed(mass:number,distance:number){
  return distance*Math.sqrt(mass/(distance*distance+softening*softening)**1.5)
}
