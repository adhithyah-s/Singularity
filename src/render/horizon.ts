import * as T from 'three'
import type { Body } from '../simulation/gravity'
import type { Impact } from '../simulation/collisions'
import shader from './horizon.glsl?raw'
import noise from './noise.glsl?raw'
import sky from './systemSky.glsl?raw'
import { tidalStreams } from './tidal'

export function diskHeat(events:readonly Impact[],id:number,time:number){
  let heat=0
  for(const e of events){
    if(e.kind!=='capture'||e.survivor!==id) continue
    const age=time-e.time
    if(age<0||age>=6) continue
    const power=.84+.21*Math.log1p(e.incomingMass*32+e.energy*.12)
    heat+=power*(.28+.72*T.MathUtils.smoothstep(age,0,.22))*Math.exp(-age*.73)*
      (1-T.MathUtils.smoothstep(age,4,6))
  }
  return Math.min(1.8,heat)
}

// Only allocate the full-resolution color/depth targets while a hole exists.
export function horizonPass(map:T.Texture,backdrop?:{nebula:T.Texture,drift:T.Vector2,scale:T.Vector2}){
  const streams=tidalStreams()
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const u={
    detailLevel:{value:1},
    sky:{value:null as T.Texture|null},depths:{value:null as T.DepthTexture|null},
    pattern:{value:map},center:{value:new T.Vector3()},axis:{value:new T.Vector3()},
    east:{value:new T.Vector3()},
    rayScale:{value:new T.Vector2()},clipRange:{value:new T.Vector2()},
    seconds:{value:0},radius:{value:1},heat:{value:0},pixel:{value:0}
  }
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:backdrop?{...u,
      nebula:{value:backdrop.nebula},drift:{value:backdrop.drift},scale:{value:backdrop.scale}
    }:u,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:backdrop?'#define LENS_SKY\n'+noise+'\n'+sky+'\n'+shader:shader
  }))
  plane.frustumCulled=false
  scene.add(plane)
  let target:T.WebGLRenderTarget|undefined
  function release(){
    target?.dispose()
    target=undefined
    u.sky.value=u.depths.value=null
  }
  return {
    render(renderer:T.WebGLRenderer,world:T.Scene,eye:T.PerspectiveCamera,hole:Body|undefined,
      time:number,events:readonly Impact[],reduced:boolean,detail=1){
      u.detailLevel.value=detail
      if(!hole){
        if(target) release()
        renderer.clear()
        renderer.render(world,eye)
        return
      }
      const {width,height}=renderer.domElement
      if(!target){
        target=new T.WebGLRenderTarget(width,height,{depthTexture:new T.DepthTexture(width,height)})
        u.sky.value=target.texture
        u.depths.value=target.depthTexture
      }
      target.setSize(width,height)
      const view=eye.matrixWorldInverse
      u.center.value.fromArray(hole.position).applyMatrix4(view)
      u.axis.value.set(.025,.956,-.292).transformDirection(view)
      u.east.value.set(.956,-.025,0).transformDirection(view)
      u.rayScale.value.set(1/eye.projectionMatrix.elements[0],1/eye.projectionMatrix.elements[5])
      u.clipRange.value.set(eye.near,eye.far)
      u.radius.value=hole.radius
      u.seconds.value=time*(reduced ? .35 : 1)
      u.heat.value=diskHeat(events,hole.id,time)*(reduced ? .52 : 1)
      u.pixel.value=2*u.rayScale.value.y*u.center.value.length()/(height*hole.radius)
      const output=renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(world,eye)
      renderer.setRenderTarget(output)
      renderer.clear()
      renderer.render(scene,camera)
      streams.render(renderer,eye,hole,events,time,target.depthTexture!,reduced)
    },
    dispose(){release();streams.dispose();plane.geometry.dispose();plane.material.dispose()}
  }
}
