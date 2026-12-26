import * as T from 'three'
import { angularScale } from './ringMotion'
import { seeded } from './shared'
import belt from './belt.glsl?raw'
import noise from './noise.glsl?raw'

// The profile covers radii 1..4. Average fine gaps in mip levels so the
// projected shadow and the ice use the same optical depth at every zoom.
export function ringProfile(){
  const size=4096
  const data=new Uint8Array(size*4)
  const rand=seeded(2064)
  const layers=[11,39,117,421,1280].map(count=>Array.from({length:count+2},rand))
  for(let i=0;i<size;i++){
    const u=(i+.5)/size,r=1+3*u
    const sample=(k:number)=>{
      const row=layers[k],x=u*(row.length-2),j=Math.floor(x)
      return T.MathUtils.lerp(row[j],row[j+1],T.MathUtils.smoothstep(x-j,0,1))
    }
    const lane=(lo:number,hi:number,edge:number)=>
      T.MathUtils.smoothstep(r,lo-edge,lo)*(1-T.MathUtils.smoothstep(r,hi,hi+edge))
    const line=(at:number,width:number)=>Math.exp(-Math.abs(at-r)/width)
    const main=lane(1.49,1.87,.021),outer=lane(2.025,2.334,.019)
    const broad=sample(0),medium=sample(1),fine=sample(2),grain=sample(3)
    let depth=.11*lane(1.32,1.464,.06)+.26*line(1.397,.008)+.72*main
      +.24*line(1.945,.007)+.5*outer+.55*line(2.422,.009)
      +.098*line(2.68,.31)*lane(2.45,3.66,.09)+.09*line(2.847,.009)
    depth*=.21+.32*broad+.34*medium+.47*fine+.43*grain+.19*sample(4)
    depth*=1-.96*lane(1.662,1.678,.003)-.78*lane(1.766,1.771,.003)
      -.98*lane(2.168,2.192,.004)-.89*lane(2.29,2.296,.003)
    const amber=.54*main+.31*medium+.15*fine
    data[4*i]=139+111*amber
    data[4*i+1]=186+42*grain
    data[4*i+2]=249-68*amber
    data[4*i+3]=Math.round(255*Math.min(.97,depth))
  }
  return data
}

export function ringTexture(){
  const data=ringProfile()
  const texture=new T.DataTexture(data,data.length/4,1)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export function ringSheet(profile:T.IUniform,sun:T.IUniform,observer:T.Vector3){
  const material=new T.ShaderMaterial({
    uniforms:{ringMap:profile,sun,observer:{value:observer},center:{value:new T.Vector3()},
      seconds:{value:0},angularScale:{value:angularScale},sunSpread:{value:.1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec3 p,pole;
      varying vec2 coord;
      void main(){
        coord=position.xy;
        pole=normalize(modelMatrix[2].xyz);
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:noise+belt
  })
  return new T.Mesh(new T.RingGeometry(1.21,3.85,512),material)
}
