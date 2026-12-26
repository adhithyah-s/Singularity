import * as T from 'three'
import { forecastTicks,longHistory,stride,ticksPerSecond,type Paths } from '../simulation/paths'

// Translate by the followed star's displacement at the same sample time.
// Use the camera's own blend weights when moving between stars or zooming out.
export class OrbitFrame {
  private anchors:{slot:number,weight:number,now:Float64Array}[]=[]
  private sample=new Float64Array(3)
  private count=0
  clear(){this.count=0}
  get anchor(){return this.count===1&&this.anchors[0].weight===1?this.anchors[0].slot:-1}
  follow(paths:Paths,slot:number,tick:number,weight:number){
    const anchor=this.anchors[this.count++]??={slot,weight,now:new Float64Array(3)}
    anchor.slot=slot
    anchor.weight=weight
    paths.point(slot,tick,anchor.now,0,true)
  }
  shift(paths:Paths,t:number,out:Float32Array,index:number){
    for(let i=0;i<this.count;i++){
      const {slot,weight,now}=this.anchors[i]
      paths.point(slot,Math.max(paths.historyStart(slot),t),this.sample,0,true)
      for(let k=0;k<3;k++)out[index+k]+=weight*(now[k]-this.sample[k])
    }
  }
}

export function ribbon(tint:T.Vector3,future=false){
  const count=(future?forecastTicks:longHistory)/stride
  // The index buffer addresses two vertices per sample. Each vertex has
  // its own XYZ position even though the shader spreads the pair apart.
  const data=new Float32Array((count+1)*2*3)
  const geometry=new T.BufferGeometry()
  const buffer=new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage)
  const indices:number[]=[]
  for(let i=0;i<count;i++){
    const a=i*2
    indices.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',buffer)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    uniforms:{pixels:{value:new T.Vector2()},tint:{value:tint},future:{value:Number(future)},span:{value:1},ageStep:{value:0}},
    vertexShader:`
      attribute vec3 nextPoint;
      uniform vec2 pixels;
      uniform float future,ageStep;
      varying float edge,age;
      void main(){
        int i=gl_VertexID/2;
        edge=float(gl_VertexID%2)*2.-1.;
        age=float(i)*ageStep;
        vec4 a=projectionMatrix*viewMatrix*vec4(position,1.);
        vec4 b=projectionMatrix*viewMatrix*vec4(nextPoint,1.);
        vec2 d=(b.xy*a.w-a.xy*b.w)*pixels;
        d/=max(.00001,length(d));
        float width=mix(20.-11.*age,13.,future);
        a.xy+=vec2(-d.y,d.x)*edge*width*a.w/pixels;
        gl_Position=vec4(a.xy,a.w*.999999,a.w);
      }`,
    fragmentShader:`
      varying float edge,age;
      uniform vec3 tint;
      uniform float future,span;
      void main(){
        float r=edge*edge;
        float core=exp(-r*76.);
        float glow=exp(-r*4.);
        float tail=1.-smoothstep(max(0.,span-.12),max(.001,span),age);
        float intensity=(core+.29*glow)*pow(max(0.,1.-age),1.28)*tail;
        if(future>.5){
          // Attenuate fine dashes as perspective squeezes them below a pixel.
          float phase=age*16.;
          float blur=clamp(fwidth(phase),.035,.5);
          float dash=smoothstep(.19-blur*.5,.19+blur*.5,abs(fract(phase+.5)-.5));
          intensity=(core+.25*glow)*(.1+.84*mix(dash,.62,smoothstep(.22,.5,blur)));
        }
        gl_FragColor=vec4(mix(tint,vec3(1.),core*.27),intensity);
      }`
  })
  const next=new T.BufferAttribute(new Float32Array((count+1)*6),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('nextPoint',next)
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  return {mesh,update(paths:Paths,i:number,t:number,w:number,h:number,frame?:OrbitFrame){
    const span=future?T.MathUtils.clamp(paths.impactTick(i)-t,0,forecastTicks):T.MathUtils.clamp(t-paths.historyStart(i),0,paths.trailTicks)
    const n=Math.ceil(span/stride)
    // Fade at the selected history length even when the backing buffer
    // holds a longer trail, or the body has just been created.
    material.uniforms.span.value=span/(future?forecastTicks:paths.trailTicks)
    material.uniforms.ageStep.value=material.uniforms.span.value/Math.max(1,n)
    material.uniforms.pixels.value.set(w,h)
    geometry.setDrawRange(0,n*6)
    if(!n) return
    for(let j=0;j<=n;j++){
      const time=t+(future?1:-1)*j*span/n
      paths.point(i,time,data,j*6)
      frame?.shift(paths,time,data,j*6)
      data.copyWithin(j*6+3,j*6,j*6+3)
    }
    next.array.set(data.subarray(6,6*(n+1)))
    for(let k=0;k<6;k++) next.array[n*6+k]=2*data[n*6+k]-data[(n-1)*6+k]
    next.needsUpdate=buffer.needsUpdate=true
  }}
}

// Three one-second glints and a hollow endpoint. Depth-test the markers
// behind solid silhouettes just like the ribbons, even at extreme zoom.
export function forecastMarkers(){
  const position=new T.BufferAttribute(new Float32Array(4*3),3).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry().setAttribute('position',position)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{last:{value:3},impact:{value:false},scale:{value:1}},
    vertexShader:`
      uniform float last,scale;
      uniform bool impact;
      varying float tip;
      void main(){
        tip=step(last,float(gl_VertexID));
        vec4 a=projectionMatrix*viewMatrix*vec4(position,1.);
        gl_Position=vec4(a.xy,impact&&tip>.5?0.:a.w*.999999,a.w);
        gl_PointSize=mix(14.,24.,tip)*scale;
      }`,
    fragmentShader:`
      uniform bool impact;
      varying float tip;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=length(q);
        float ring=1.-smoothstep(.035,.16,abs(r-.38));
        float point=exp(-r*r*30.);
        vec3 color=impact&&tip>.5?vec3(1.,.12,.04):vec3(1.,.76,.36);
        gl_FragColor=vec4(color,mix(point,ring,tip)+.44*exp(-r*r*4.));
      }`
  })
  const mesh=new T.Points(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=4
  return {mesh,update(paths:Paths,i:number,t:number,scale:number,frame?:OrbitFrame){
    const stop=paths.impactTick(i)
    const limit=Math.max(t,Math.min(t+forecastTicks,stop))
    const count=Math.max(1,Math.ceil((limit-t)/ticksPerSecond-1e-8))
    for(let k=0;k<count;k++){
      const time=k===count-1?limit:t+(k+1)*ticksPerSecond
      paths.point(i,time,position.array as Float32Array,3*k)
      frame?.shift(paths,time,position.array as Float32Array,3*k)
    }
    material.uniforms.last.value=count-1
    material.uniforms.impact.value=stop<=t+forecastTicks
    material.uniforms.scale.value=scale
    geometry.setDrawRange(0,count)
    position.needsUpdate=true
  }}
}
