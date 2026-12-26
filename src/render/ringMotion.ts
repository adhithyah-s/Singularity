import { DynamicDrawUsage, type InstancedMesh } from 'three'

// Art-directed time scale for circular orbits. One lap at radius 3 takes
// 72 seconds. Both the instanced fragments and the dust use omega = k/r^1.5.
export const angularScale=2*Math.PI*3**1.5/72

export function ringOrbit(layer: InstancedMesh) {
  const attr=layer.instanceMatrix
  attr.setUsage(DynamicDrawUsage)
  const m=attr.array
  const seed=m.slice(0,layer.count*16)
  let lastTime=-1
  const rates=new Float64Array(layer.count)
  for(let i=0;i<layer.count;i++){
    const j=16*i
    rates[i]=angularScale/Math.hypot(seed[j+12],seed[j+13])**1.5
  }
  // The initial frustum bound may omit fragments after they change longitude.
  layer.frustumCulled=false
  return (seconds:number)=>{
    if(seconds===lastTime) return
    lastTime=seconds
    for(let i=0;i<layer.count;i++){
      const a=rates[i]*seconds
      const c=Math.cos(a),s=Math.sin(a)
      // Rotate the original basis and translation in the tilted ring plane.
      // Recomputing from the seed avoids accumulating drift over many laps.
      for(let j=i*16;j<i*16+16;j+=4){
        const x=seed[j], y=seed[j+1]
        m[j]=c*x-s*y
        m[j+1]=s*x+c*y
      }
    }
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,seed.length)
    attr.needsUpdate=true
  }
}
