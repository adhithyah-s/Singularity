import { circularSpeed, type Body } from './gravity'

// Distances are in simulation units. Start each planet at periapsis, rotating
// its orbital plane about the line of apsides. Small tilts break coplanarity.
export const planets=[
  {name:'Cinder',mass:.012,radius:.007,axis:7,e:.115,phase:2.56,tilt:.115},
  {name:'Pelagos',mass:.03,radius:.015,axis:15,e:0,phase:-.64,tilt:0},
  {name:'Vesper',mass:.24,radius:.042,axis:24,e:.075,phase:3.57,tilt:-.08}
]

export function firstLightBodies():Body[]{
  const star:Body={id:0,star:true,mass:100,radius:1.5,position:[0,0,0],velocity:[0,0,0]}
  const bodies=[star]
  for(const [i,p] of planets.entries()){
    const r=p.axis*(1-p.e)
    const speed=circularSpeed(star.mass+p.mass,r)*Math.sqrt(1+p.e)
    const c=Math.cos(p.phase), s=Math.sin(p.phase)
    const v=speed*Math.cos(p.tilt)
    bodies.push({
      id:bodies.length,mass:p.mass,radius:p.radius,surfaceRadius:p.radius*[45,32,19][i],
      position:[r*c,0,-r*s],velocity:[-v*s,speed*Math.sin(p.tilt),-v*c]
    })
  }
  // Place the barycentre at rest without pinning the star in space.
  const total=bodies.reduce((sum,b)=>sum+b.mass,0)
  for(const key of ['position','velocity'] as const){
    for(let k=0;k<3;k++){
      const center=bodies.reduce((sum,b)=>sum+b.mass*b[key][k],0)/total
      for(const b of bodies) b[key][k]-=center
    }
  }
  return bodies
}
