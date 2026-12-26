import {Vector3} from 'three'
import {seeded} from '../core/seed'
import {circularSpeed,type Body} from './gravity'

export function meteorShower():Body[]{
  const sun:Body={id:0,star:true,mass:100,radius:1.5,position:[0,0,0],velocity:[0,0,0]}
  const planet:Body={id:2,mass:.33,radius:.048,surfaceRadius:1.12,position:[-24,0,10],velocity:[0,0,0]}
  const speed=circularSpeed(sun.mass+planet.mass,26)
  planet.velocity=[speed*10/26,0,speed*24/26]
  for(const key of ['position','velocity'] as const){
    for(let k=0;k<3;k++){
      const shift=planet[key][k]*planet.mass/(sun.mass+planet.mass)
      sun[key][k]-=shift
      planet[key][k]-=shift
    }
  }
  return [sun,planet]
}

// Parallel arrivals from a common radiant. Solve for the intersection
// with the upper atmosphere by tracing each terminal point backwards.
// Distances are relative to the visible radius, independent of the camera.
export function entries(seed:number){
  const random=seeded(seed^0x711da)
  const radiant=new Vector3(-1,.76,.34).normalize()
  const east=new Vector3().crossVectors(radiant,new Vector3(0,1,0)).normalize()
  const north=new Vector3().crossVectors(east,radiant)
  return Array.from({length:152},()=>{
    const phi=random()*2*Math.PI
    const dir=radiant.clone().addScaledVector(north,.1*(random()-.5)).normalize()
    const projection=.075+random()*.72
    const normal=east.clone().multiplyScalar(Math.cos(phi)).addScaledVector(north,Math.sin(phi))
    normal.multiplyScalar(Math.sqrt(1-projection*projection)).addScaledVector(radiant,projection).normalize()
    const power=random()**3
    const end=normal.multiplyScalar(1.014+.055*(1-power)*random())
    const height=1.15+.075*random()
    const dot=end.dot(dir)
    const distance=Math.sqrt(dot*dot+height*height-end.lengthSq())-dot
    const start=end.clone().addScaledVector(dir,distance)
    const period=4.2+random()*4.9
    return {start,end,period,offset:random()*period,duration:.38+distance*.87+power*.2,power}
  })
}
