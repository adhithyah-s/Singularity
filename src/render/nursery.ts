import * as T from 'three'
import {seeded} from '../core/seed'
import type {Body} from '../simulation/gravity'
import {diskInner,diskOuter,drift,orbitalClock,transit} from '../simulation/protostar'
import common from './nursery.glsl?raw'
import disk from './natalDisk.glsl?raw'
import grains from './infall.vert.glsl?raw'
import outflow from './outflow.vert.glsl?raw'
import bowShock from './bowShock.glsl?raw'
import noise from './noise.glsl?raw'

export function nursery(scene:T.Scene,pattern:T.Texture){
  const group=new T.Group()
  group.rotation.z=.26
  scene.add(group)
  const uniforms={clockTime:{value:0},disk:{value:new T.Vector3(diskInner,diskOuter,drift)},
    crossing:{value:transit},pixels:{value:1},gain:{value:1},pattern:{value:pattern},
    exposure:{value:1}}
  const style={transparent:true,depthWrite:false}
  const ring=new T.RingGeometry(diskInner,diskOuter,192,44)
  // Keep both faces in the same frame as the grains and polar outflow.
  const faces=[-1,1].map(sign=>{
    const material=new T.ShaderMaterial({...style,uniforms:{...uniforms,face:{value:sign}},
      side:T.DoubleSide,forceSinglePass:true,
      vertexShader:common+`
        varying vec3 spot;
        uniform float face;
        void main(){
          float r=length(position.xy),a=atan(position.y,position.x);
          spot=vec3(position.x,planeHeight(r,a)+face*.65*thickness(r),-position.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(spot,1.);
        }`,
      fragmentShader:common+disk})
    const mesh=new T.Mesh(ring,material)
    group.add(mesh)
    return mesh
  })
  const count=36000
  const data=new Float32Array(count*3),params=new Float32Array(count*3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(data,3))
  geometry.setAttribute('params',new T.BufferAttribute(params,3))
  let lastSeed=-1
  function populate(seed:number){
    const random=seeded(seed)
    for(let i=0;i<data.length;i+=3){
      data[i]=random()
      data[i+1]=random()
      data[i+2]=(random()+random()+random()-1.5)*1.84
      params[i]=random()
      params[i+1]=random()
      params[i+2]=random()
    }
    geometry.attributes.position.needsUpdate=geometry.attributes.params.needsUpdate=true
    lastSeed=seed
  }
  function swarm(shader:string){
    const points=new T.Points(geometry,new T.ShaderMaterial({...style,uniforms,
      blending:T.AdditiveBlending,vertexShader:common+shader,
      fragmentShader:`varying vec3 light;
        void main(){
          vec2 q=gl_PointCoord*2.-1.;
          float r=dot(q,q);
          gl_FragColor=vec4(light*(exp(-6.*r)+.18*exp(-3.*r)),1.);
        }`}))
    points.frustumCulled=false
    points.renderOrder=4
    group.add(points)
    return points
  }
  const particles=swarm(grains)
  const beam=swarm(outflow)
  const cap=new T.PlaneGeometry(1,1,48,128)
  const lobes=[-1,1].map(pole=>{
    const mesh=new T.Mesh(cap,new T.ShaderMaterial({...style,side:T.DoubleSide,forceSinglePass:true,
      blending:T.AdditiveBlending,uniforms:{clockTime:uniforms.clockTime,pole:{value:pole}},
      vertexShader:common+noise+`
        uniform float pole;
        varying vec3 shell;
        varying float edge,side;
        void main(){
          side=pole;
          edge=uv.x;
          float a=tau*uv.y;
          vec3 q=radial(a)*edge;
          float curl=noise2(q.xz*4.+.1*clockTime+pole);
          float rough=noise2(q.xz*13.+curl*2.+clockTime*.17);
          float shape=.76+.4*curl+.13*rough;
          float tip=9.38+.18*sin(clockTime*.31);
          shell=q*3.32*shape;
          shell.y=tip-3.93*edge*edge*shape-.46*(curl-.5)-.18*(rough-.5);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pole*shell,1.);
        }`,
      fragmentShader:noise+bowShock}))
    mesh.frustumCulled=false
    mesh.renderOrder=4
    group.add(mesh)
    return mesh
  })
  const glow=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...style,
    blending:T.AdditiveBlending,uniforms:{exposure:uniforms.exposure},
    vertexShader:`varying vec2 q;
      void main(){
        q=position.xy*5.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        float radius=length(modelMatrix[0].xyz);
        eye.xyz+=vec3(q,1.01)*radius;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec2 q;
      uniform float exposure;
      void main(){
        float r=length(q),h=max(0.,r-1.);
        vec3 color=vec3(1.,.45,.09)*(.28*exp(-h*1.02)+.42*exp(-h*6.));
        color+=vec3(.32,.31,.24)*exp(-r*r*1.5);
        gl_FragColor=vec4(color,exposure*(1.-smoothstep(3.,5.,r)));
      }`}))
  glow.renderOrder=1
  group.add(glow)
  const eye=new T.Vector3()
  return {
    render(body:Body|undefined,t:number,seed:number,camera:T.PerspectiveCamera,height:number,eco:boolean,reduced:boolean,jets:boolean){
      group.visible=!!body
      if(!body)return
      beam.visible=jets
      for(const lobe of lobes)lobe.visible=jets
      if(lastSeed!==seed)populate(seed)
      group.position.fromArray(body.position)
      group.scale.setScalar(body.radius)
      const side=eye.copy(camera.position).sub(group.position).applyAxisAngle(groupAxis,-group.rotation.z).y
      faces[0].renderOrder=side>0?2:3
      faces[1].renderOrder=side>0?3:2
      uniforms.clockTime.value=orbitalClock(body,t)*(reduced?.32:1)
      uniforms.pixels.value=body.radius*.5*height*camera.projectionMatrix.elements[5]
      uniforms.exposure.value=.86/Math.max(1,camera.zoom/1.2)
      uniforms.gain.value=(eco?1.6:1)*(reduced?.8:1)
      geometry.setDrawRange(0,eco?count/2:count)
    },
    dispose(){
      group.removeFromParent()
      ring.dispose()
      cap.dispose()
      for(const lobe of lobes)lobe.material.dispose()
      beam.material.dispose()
      glow.material.dispose()
      glow.geometry.dispose()
      for(const face of faces)face.material.dispose()
      geometry.dispose()
      particles.material.dispose()
    }
  }
}
const groupAxis=new T.Vector3(0,0,1)
