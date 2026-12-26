import * as T from 'three'
import {seeded} from '../core/seed'
import {cinderPeriod,flightArc,vents} from '../simulation/volcano'
import {displayRadius,type Body} from '../simulation/gravity'
import vertexShader from './fountains.vert.glsl?raw'

export const dropletCount=24000

export function fountains(){
  const uniforms={clockTime:{value:0},spinRate:{value:0},surfaceFrame:{value:new T.Matrix3()},
    pixels:{value:0},power:{value:1}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,fragmentShader:`
      varying vec3 fire;
      varying float haze;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        float light=mix(exp(-6.*r)+.13*exp(-3.*r),exp(-4.*r),haze);
        gl_FragColor=vec4(fire*light*(1.-smoothstep(.7,1.,r)),1.);
      }`})
  const geometry=new T.BufferGeometry()
  function attr(name:string,size:number){
    const a=new T.BufferAttribute(new Float32Array(dropletCount*size),size)
    geometry.setAttribute(name,a)
    return a
  }
  const position=attr('position',3),transverse=attr('transverse',3),orbit=attr('orbit',4),trait=attr('trait',4)
  const spray=new T.Points(geometry,material)
  spray.frustumCulled=false
  spray.renderOrder=4
  let lastSeed=-1,lastRate=0
  function populate(seed:number,rate:number){
    const random=seeded(seed^0x4f12)
    const pole=new T.Vector3(0,1,0),east=new T.Vector3(),north=new T.Vector3(),v=new T.Vector3()
    for(let i=0;i<dropletCount;i++){
      const id=i%vents.length,vent=vents[id]
      east.crossVectors(pole,vent).normalize()
      north.crossVectors(vent,east)
      // Distinct streams leave each caldera. Keep their velocities below
      // orbital speed and include the tangential motion of the rotating crust.
      // Concentrate part of the spray into coherent streams. The rest
      // disperses around them as a slower shower of cooling embers.
      const jet=random()<.46
      const stream=Math.floor(random()*7)
      const bearing=stream*2.4+id+(random()-.5)*(jet?.075:1.2)
      const scatter=jet?.29+.09*Math.cos(stream*2.1)+.022*random():.055+.34*random()**1.4
      v.crossVectors(pole,vent).multiplyScalar(rate)
        .addScaledVector(east,scatter*Math.sin(bearing))
        .addScaledVector(north,scatter*Math.cos(bearing))
      const speed=Math.min(.85,v.length())
      v.normalize()
      const ceiling=id===0?.68:.53
      const altitude=jet?ceiling*(.68+.28*Math.cos(stream*1.71)+.065*random()):
        ceiling*(.09+.91*random()**1.6)
      const {e,a,half}=flightArc(altitude,speed)
      position.setXYZ(i,vent.x,vent.y,vent.z)
      transverse.setXYZ(i,v.x,v.y,v.z)
      orbit.setXYZW(i,e,a,half,1-a*(1-e))
      const glow=random()<.055,scale=random()
      const size=glow?.085+.17*scale:.006+.023*scale**3
      const light=glow?.024:(jet?.48:.67)+1.05*random()**3
      trait.setXYZW(i,random(),size,light,1.68*id)
    }
    for(const data of [position,transverse,orbit,trait])data.needsUpdate=true
    lastSeed=seed
    lastRate=rate
  }
  return {
    render(host:T.Mesh<T.SphereGeometry,T.ShaderMaterial>|undefined,body:Body|undefined,t:number,seed:number,
      camera:T.PerspectiveCamera,height:number,eco:boolean,reduced:boolean){
      if(!host||!body){spray.removeFromParent();return}
      if(spray.parent!==host)host.add(spray)
      const radius=displayRadius(body)
      const rate=Math.sqrt(body.mass/radius**3)
      // Do not reseed if the object is stretched just before a capture.
      const spinRate=2*Math.PI/(cinderPeriod*rate)
      if(lastSeed!==seed||spinRate!==lastRate)populate(seed,spinRate)
      uniforms.surfaceFrame.value.copy(host.material.uniforms.surfaceFrame.value)
      uniforms.clockTime.value=t*rate*(reduced?.45:1)
      host.material.uniforms.magmaTime.value=uniforms.clockTime.value
      uniforms.spinRate.value=spinRate
      uniforms.pixels.value=radius*.5*height*camera.projectionMatrix.elements[5]
      uniforms.power.value=(eco?1.6:1)*(reduced?.58:1)
      geometry.setDrawRange(0,eco?dropletCount/2:dropletCount)
    },
    dispose(){
      spray.removeFromParent()
      geometry.dispose()
      material.dispose()
    }
  }
}