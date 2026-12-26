import * as T from 'three'
import { seeded, sun } from './shared'
import { angularScale } from './ringMotion'

function points(positions: number[], sizes: number[], colors: number[], sky: boolean) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('lum', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('size', new T.Float32BufferAttribute(sizes, 1))
  if(!sky){
    const speeds=new Float32Array(sizes.length)
    for(let i=0;i<speeds.length;i++){
      speeds[i]=angularScale/Math.hypot(positions[3*i],positions[3*i+1])**1.5
    }
    geometry.setAttribute('speed',new T.BufferAttribute(speeds,1))
  }
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms: { sun: {value:sun}, scale: {value:1}, phase: {value:0} },
    defines: sky ? {SKY:1} : {},
    vertexShader: `
      attribute vec3 lum;
      attribute float size;
      attribute float speed;
      uniform float scale;
      uniform float phase;
      #ifdef SKY
        uniform mat4 skyProjection;
      #endif
      uniform vec3 sun;
      varying vec3 flux;
      varying float vSize;
      void main(){
        vec3 local=position;
        #ifndef SKY
          float a=phase*speed;
          float cs=cos(a), sn=sin(a);
          local.xy=mat2(cs,sn,-sn,cs)*local.xy;
        #endif
        vec4 w=modelMatrix*vec4(local,1.);
        #ifdef SKY
          gl_Position=skyProjection*w;
          gl_Position.z=gl_Position.w;
        #else
          gl_Position=projectionMatrix*viewMatrix*w;
        #endif
        float s=size*scale/min(1.6,max(.16,gl_Position.w));
        // Spread sub-pixel specks across neighboring pixels instead of
        // snapping each one to a different pixel as the ring advances.
        gl_PointSize=max(s,2.5);
        vSize=gl_PointSize;
        float coverage=max(s,1.)/gl_PointSize;
        flux=lum*min(1.,s)*coverage*coverage;
        #ifndef SKY
          vec3 L=normalize(sun);
          float shadow=length(w.xyz-L*min(0.,dot(w.xyz,L)));
          flux*=vec3(.88-.12*local.x,.95,1.+.12*local.x);
          flux*=mix(vec3(.12,.23,.38),vec3(1.),smoothstep(.89,1.12,shadow));
          flux*=smoothstep(.05,.42,gl_Position.w);
        #endif
      }`,
    fragmentShader: `
      varying float vSize;
      varying vec3 flux;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float r=length(q);
        float intensity=1.-smoothstep(.0,1.,r);
        #ifdef SKY
          if(vSize>7.) {
            intensity=exp(-r*5.)*.56+exp(-r*r*220.)
              +.42*exp(-min(q.x,q.y)*63.)*max(0.,1.-r);
          }
        #endif
        gl_FragColor=vec4(flux*intensity,1.);
      }`
  })
  return new T.Points(geometry, material)
}

export function stars() {
  const rand = seeded(830128)
  const xyz:number[]=[], radii:number[]=[], rgb:number[]=[]
  for(let i=0;i<35000;i++){
    const x=(rand()-.5)*11
    const y=i<18000 ? (rand()-.5)*8 : .45*x-.21+(rand()+rand()+rand()-1.5)*1.1
    xyz.push(x,y,-5-rand())
    const hero = i<85
    const b=hero ? .9+rand()*.6 : .07+Math.pow(rand(),5)*.86
    radii.push(hero ? 10+rand()*20 : .55+rand()*1.9)
    const hot=rand()
    rgb.push(b*(.63+hot*.48),b*.86,b*(1.23-.58*hot))
  }
  return points(xyz,radii,rgb,true)
}

export function iceDust() {
  const rand=seeded(9017)
  const xyz:number[]=[], radii:number[]=[], rgb:number[]=[]
  for(let i=0;i<128000;i++){
    const t=rand()*Math.PI*2
    const r=i<51000 ? 1.48+rand()*.42 : i<84000 ? 2.02+rand()*.34 : 2.42+Math.pow(rand(),1.7)*1.36
    if(Math.abs(r-1.67)<.008 || Math.abs(r-2.18)<.012) continue
    const x=r*Math.cos(t)
    xyz.push(x,r*Math.sin(t),(rand()+rand()-1)*(r<2.4?.011:.076))
    radii.push(.48+Math.pow(rand(),4)*(r>2.4?3.1:1.56))
    const b=(.07+Math.pow(rand(),4)*.76)*(r>2.45?.63:1)
    rgb.push(b,b,b)
  }
  return points(xyz,radii,rgb,false)
}
