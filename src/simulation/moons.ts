import { circularSpeed,type Body } from './gravity'

// A compact scaled system. Both satellites start well inside the giant's
// sphere of influence. After initialization every body follows the solver.
export function twinMoons():Body[]{
  const sun:Body={id:0,star:true,mass:100,radius:1.5,position:[0,0,0],velocity:[0,0,0]}
  const giant:Body={id:3,mass:5,radius:.31,surfaceRadius:1.06,position:[0,0,0],velocity:[0,0,0]}
  function satellite(id:number,mass:number,radius:number,r:number,phase:number,tilt:number):Body{
    const speed=circularSpeed(giant.mass+mass,r)
    const x=Math.sin(phase),z=Math.cos(phase),c=Math.cos(tilt),s=Math.sin(tilt)
    return {id,mass,radius:radius*.18,surfaceRadius:radius,
      position:[r*x,r*s*z,r*c*z],velocity:[speed*z,-speed*s*x,-speed*c*x]}
  }
  const inner=satellite(4,.006,.231,1.72,.465,.052)
  const outer=satellite(5,.002,.169,3.13,-1.96,-.105)
  const family=[giant,inner,outer]
  const mass=giant.mass+inner.mass+outer.mass
  // Put the planet and its moons about their common centre of mass. Then
  // give that centre and the star equal and opposite orbital momentum.
  const total=sun.mass+mass
  const distance=38
  const speed=circularSpeed(total,distance)
  const radial=[-.68,0,-Math.sqrt(1-.68**2)]
  const tangent=[radial[2],0,-radial[0]]
  for(const key of ['position','velocity'] as const){
    for(let k=0;k<3;k++){
      const offset=key==='position'?distance*radial[k]:speed*tangent[k]
      const local=(inner.mass*inner[key][k]+outer.mass*outer[key][k])/mass
      sun[key][k]=offset===0?0:-mass/total*offset
      for(const b of family)b[key][k]+=sun.mass/total*offset-local
    }
  }
  return [sun,...family]
}
