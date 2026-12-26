import { MathUtils, OrthographicCamera, Vector3 } from 'three'

export const duration = 6200
export const home = { yaw:0, pitch:0, zoom:1, approach:0 }
export type Pose = typeof home
export const clamp = MathUtils.clamp
const smooth = (t:number) => t*t*(3-2*t)

// A single continuous crane shot. The flight leaves the ice early, slows for
// first contact, then floats through the last few degrees to the original still.
export function reveal(t:number):Pose {
  t=clamp(t,0,1)
  const turn=1-smooth(t)
  const approach=turn*turn
  return {
    yaw:.176*turn,
    pitch:turn*(-.104+.058*Math.sin((1-turn)*Math.PI)),
    zoom:1+.21*turn,
    approach
  }
}

// Ease into the scene's own framing without changing the simulation or its clock.
export function arrive(target:Pose,t:number):Pose {
  const remaining=1-smooth(clamp(t,0,1))
  return {...target,
    yaw:target.yaw-.32*remaining,
    pitch:target.pitch+.09*remaining,
    zoom:target.zoom*Math.exp(-.31*remaining)
  }
}

export function recenter(start:Pose,t:number):Pose {
  const f=1-smooth(clamp(t,0,1))
  const angle=Math.atan2(Math.sin(start.yaw),Math.cos(start.yaw))
  return {yaw:angle*f, pitch:start.pitch*f, zoom:1+(start.zoom-1)*f, approach:start.approach*f*f}
}

export function orbit(p:Pose,dx:number,dy:number):Pose {
  return {...p, yaw:p.yaw-dx, pitch:clamp(p.pitch+dy,-1.41,1.41)}
}

export function zoom(p:Pose,factor:number):Pose {
  return {...p, zoom:clamp(p.zoom*factor,.64,3.2)}
}

// Exact critically damped step for one fixed target. Integrating in seconds
// gives the same response at 30, 60 and 144 Hz, independent of mouse polling.
export class CameraFollow {
  private velocity={yaw:0,pitch:0,zoom:0}
  private target:Pose|null=null
  get active(){return this.target!==null}
  destination(pose:Pose){return this.target??pose}
  aim(goal:Pose){this.target=goal}
  stop(){
    this.target=null
    this.velocity.yaw=this.velocity.pitch=this.velocity.zoom=0
  }
  advance(pose:Pose,deltaMs:number):Pose {
    const goal=this.target
    if(!goal) return pose
    const dt=clamp(deltaMs,0,50)/1000
    const next={...pose}
    let settled=true
    for(const key of ['yaw','pitch','zoom'] as const){
      const rate=key==='zoom'?24:38
      const log=key==='zoom'
      const diff=log?Math.log(pose.zoom/goal.zoom):pose[key]-goal[key]
      const v=this.velocity[key]
      const b=v+rate*diff
      const decay=Math.exp(-rate*dt)
      const offset=(diff+b*dt)*decay
      this.velocity[key]=(v-b*rate*dt)*decay
      next[key]=log?goal.zoom*Math.exp(offset):goal[key]+offset
      if(Math.abs(offset)>0.000003 || Math.abs(this.velocity[key])>.0001) settled=false
    }
    if(!settled) return next
    this.stop()
    return goal
  }
}

// The physical camera pulls back from 4.4 to 21 planetary radii as the lens
// narrows. Keep finite perspective throughout so the distant star recedes
// naturally. Coordinates on the planet's center plane have w=1.
export class EclipseCamera {
  camera=new OrthographicCamera(-3,3,2,-2,4.8,1200)
  backdrop=new OrthographicCamera(-3,3,2,-2,.1,30)
  eye=new Vector3()
  projectedSun=new Vector3()
  inverseDistance=0
  radius=1
  halfH=1
  constructor(){
    this.backdrop.position.z=9
  }

  frame(pose:Pose,aspect:number,star:Vector3) {
    const {yaw,pitch,approach}=pose
    const close=Math.sqrt(approach)
    const halfH=this.halfH=Math.max(1.47,(1.56-.22*close)/aspect)/pose.zoom
    const halfW=halfH*aspect
    const pan=Math.min(.54,Math.max(.26*(1-close), (aspect-1)*.77))
    const x=pan*(1-.47*close)
    const y=.07-.27*close
    const camera=this.camera
    for(const c of [camera,this.backdrop]) {
      c.left=-halfW-x
      c.right=halfW-x
      c.top=halfH-y
      c.bottom=-halfH-y
      c.updateProjectionMatrix()
    }
    this.eye.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    camera.position.copy(this.eye).multiplyScalar(9)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    const k=this.inverseDistance=1/21+(1/4.4-1/21)*approach
    this.radius=1/Math.sqrt(1-k*k)
    const m=camera.projectionMatrix.elements
    const w0=1-9*k
    m[11]=-k
    m[15]=w0
    m[8]=-k*m[12]
    m[9]=-k*m[13]
    m[12]*=w0
    m[13]*=w0
    const nearW=w0+k*camera.near, farW=w0+k*camera.far
    m[10]=-(farW+nearW)/(camera.far-camera.near)
    m[14]=-nearW+m[10]*camera.near
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    this.projectedSun.copy(star).applyMatrix4(camera.matrixWorldInverse)
    this.projectedSun.z+=9
    const w=1-k*this.projectedSun.z
    // Keep the optical effects finite even when orbiting past the star.
    this.projectedSun.x/=Math.max(1,w)
    this.projectedSun.y/=Math.max(1,w)
    return w
  }
}
