import * as T from 'three'
import type { Body } from '../simulation/gravity'
import type { Capture,Impact } from '../simulation/collisions'
import noise from './noise.glsl?raw'

const segments=96
const life=3.8

// The wake is drawn after lensing. Test its depth against the original scene
// and mask the shadow so the ribbon can never paint over a foreground transit.
export function tidalStreams(){
  const scene=new T.Scene()
  const n=new T.Vector3(),axis=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3()
  const disk=new T.Vector3(.025,.956,-.292).normalize()
  const origin=new T.Vector3()
  const common={
    depths:{value:null as T.DepthTexture|null},viewport:{value:new T.Vector2()},
    center:{value:new T.Vector3()},clipRange:{value:new T.Vector2()},radius:{value:0}
  }
  function makeStream(){
    const geometry=new T.BufferGeometry()
    const coords=new T.BufferAttribute(new Float32Array((segments+1)*6),3).setUsage(T.DynamicDrawUsage)
    const next=new T.BufferAttribute(new Float32Array((segments+1)*6),3).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position',coords)
    geometry.setAttribute('nextPoint',next)
    const indices:number[]=[]
    for(let i=0;i<segments*2;i+=2) indices.push(i,i+1,i+2,i+1,i+3,i+2)
    geometry.setIndex(indices)
    const u={...common,age:{value:0},width:{value:0},motion:{value:1},stellar:{value:0}}
    const material=new T.ShaderMaterial({
      uniforms:u,transparent:true,depthTest:false,depthWrite:false,
      blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`
        attribute vec3 nextPoint;
        uniform float width;
        varying vec2 q;
        varying vec3 point;
        void main(){
          q=vec2(float(gl_VertexID/2)/${segments}.,float(gl_VertexID%2)*2.-1.);
          point=(modelViewMatrix*vec4(position,1.)).xyz;
          vec3 dir=mat3(viewMatrix)*(nextPoint-position);
          vec3 side=cross(dir,point);
          side/=max(.000001,length(side));
          point+=side*q.y*width*(.45+.95*q.x);
          gl_Position=projectionMatrix*vec4(point,1.);
        }`,
      fragmentShader:noise+`
        uniform sampler2D depths;
        uniform vec2 viewport,clipRange;
        uniform vec3 center;
        uniform float radius,age,motion,stellar;
        varying vec2 q;
        varying vec3 point;
        void main(){
          float depth=texture2D(depths,gl_FragCoord.xy/viewport).r;
          float z=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,depth);
          if(z< -point.z) discard;
          vec3 ray=normalize(point);
          float b=length(ray*dot(ray,center)-center)/radius;
          if(b<1.) discard;
          float t=age*motion;
          float river=noise2(vec2(q.x*8.+t*3.,q.y*2.3));
          float spray=noise2(vec2(q.x*34.+t*9.,q.y*21.));
          float y=q.y+.29*(river-.5);
          float core=exp(-y*y*97.);
          float hairs=pow(abs(cos(26.*y+river*4.)),8.);
          float dust=exp(-y*y*6.)*(.2+spray*hairs*2.);
          float life=(1.-smoothstep(.5,3.8,age))*smoothstep(0.,.08,age);
          float tail=smoothstep(0.,.12,q.x)*(1.-smoothstep(.54,1.,q.x));
          vec3 gas=mix(vec3(1.,.29,.055),vec3(.35,.62,1.),stellar);
          vec3 color=gas*dust+vec3(.83,.95,1.)*core*(1.+spray);
          gl_FragColor=vec4(color,life*tail*smoothstep(1.,1.08,b)*(.49+river));
        }`
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    scene.add(mesh)
    function update(hit:Capture,age:number,reduced:boolean){
      const history=hit.approach
      const radius=common.radius.value
      const motion=reduced ? .42 : 1
      u.age.value=age
      u.motion.value=motion
      u.stellar.value=Number(hit.absorbedStar)
      u.width.value=radius*(hit.absorbedStar?.57:.34)
      mesh.position.copy(origin)
      n.fromArray(hit.normal)
      v.fromArray(hit.incomingVelocity)
      axis.crossVectors(n,v)
      if(axis.lengthSq()<.001) axis.copy(disk)
      axis.normalize()
      // Use the last 0.8 s of relative positions. Direct drops have no
      // history, so continue their incoming direction back from contact.
      for(let j=0;j<=segments;j++){
        const f=j/segments
        if(history&&history.length>2){
          const s=f*(history.length-1),k=Math.floor(s)
          p.fromArray(history[k]).lerp(v.fromArray(history[Math.min(k+1,history.length-1)]),s-k)
        }else{
          p.copy(n).multiplyScalar(radius*(1+f*2.85)).addScaledVector(v,-.23*f)
        }
        const distance=Math.max(radius*(1+f*1.4),Math.min(radius*6,p.length()))
        const unwind=(1-f)**2
        p.applyAxisAngle(axis,unwind*(.6+age*motion*2.7)+age*motion*.38)
        p.setLength(radius*.86+(distance-radius*.86)*Math.exp(-age*.33))
        coords.setXYZ(j*2,p.x,p.y,p.z)
        coords.setXYZ(j*2+1,p.x,p.y,p.z)
      }
      next.array.set(coords.array.subarray(6))
      for(let i=segments*6;i<segments*6+6;i++) next.array[i]=2*coords.array[i]-coords.array[i-6]
      coords.needsUpdate=next.needsUpdate=true
      mesh.visible=true
    }
    return {mesh,update}
  }
  const pool:ReturnType<typeof makeStream>[]=[]
  return {
    render(renderer:T.WebGLRenderer,eye:T.PerspectiveCamera,hole:Body,events:readonly Impact[],
      time:number,depth:T.DepthTexture,reduced:boolean){
      common.depths.value=depth
      common.viewport.value.set(renderer.domElement.width,renderer.domElement.height)
      common.clipRange.value.set(eye.near,eye.far)
      common.center.value.copy(origin.fromArray(hole.position)).applyMatrix4(eye.matrixWorldInverse)
      common.radius.value=hole.radius
      if(!pool.length){
        // Prepare the stream while the disk is first shown. The capture
        // frame should only have to upload the planet's approach path.
        pool.push(makeStream())
        renderer.compile(scene,eye)
      }
      let count=0
      for(const hit of events){
        const age=time-hit.time
        if(hit.kind!=='capture'||hit.survivor!==hole.id||age<0||age>=life) continue
        if(count===pool.length) pool.push(makeStream())
        pool[count++].update(hit,age,reduced)
      }
      for(let i=count;i<pool.length;i++) pool[i].mesh.visible=false
      if(count) renderer.render(scene,eye)
    },
    dispose(){
      common.depths.value=null
      for(const {mesh} of pool){mesh.geometry.dispose();mesh.material.dispose()}
    }
  }
}
