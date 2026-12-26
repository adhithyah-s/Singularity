import {plateGeometry,plateVertex,plateFragment} from './plates'
import { PlanetPalette } from './planetPalette'
import * as T from 'three'
import { rockLimit,type Debris } from '../simulation/debris'
import noise from './noise.glsl?raw'

// Two draws for all collisions. Both layers use the same interpolated
// positions so the dust is pulled apart by the same orbits as the rocks.
export function debrisField(scene:T.Scene){
  const centers=new T.InstancedBufferAttribute(new Float32Array(rockLimit*4),4)
  const params=new T.InstancedBufferAttribute(new Float32Array(rockLimit*2),2)
  centers.setUsage(T.DynamicDrawUsage)
  params.setUsage(T.DynamicDrawUsage)
  const uniforms={sun:{value:new T.Vector3()},motion:{value:1},densityLimit:{value:.56}}
  function layer(shape:T.BufferGeometry,material:T.ShaderMaterial){
    const geometry=new T.InstancedBufferGeometry()
    geometry.setAttribute('position',shape.getAttribute('position'))
    geometry.setIndex(shape.index)
    geometry.setAttribute('centerSize',centers)
    geometry.setAttribute('ageSeed',params)
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  }
  const rocks=layer(plateGeometry(),new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,vertexShader:plateVertex,fragmentShader:plateFragment
  }))
  // Upload the cut geometry on birth or compaction only, never per frame.
  const cuts=['cutA','cutB','cutC','cutD','originSize'].map(name=>{
    const attr=new T.InstancedBufferAttribute(new Float32Array(rockLimit*4),4)
    attr.setUsage(T.DynamicDrawUsage)
    rocks.geometry.setAttribute(name,attr)
    return attr
  })
  const slots:Debris['rocks']=[]
  const palette=new PlanetPalette(0)
  const tint=new T.Vector3()
  const dust=layer(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 centerSize;
      attribute vec2 ageSeed;
      varying vec2 q;
      uniform float densityLimit;
      varying float age,seed;
      void main(){
        age=ageSeed.x;
        seed=ageSeed.y;
        q=position.xy;
        if(age>=10. || seed>densityLimit){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
        float radius=.09+centerSize.w*1.34+(.54+1.12*seed)*age/(1.+.16*age);
        p.xy+=q*radius;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:noise+`
      uniform float motion;
      varying vec2 q;
      varying float age,seed;
      void main(){
        float r=dot(q,q);
        if(r>1.) discard;
        float time=age*motion;
        vec2 uv=q*2.3+seed*145.;
        float swell=noise2(uv+time*.13);
        uv+=swell*.86;
        float f=swell*.45+noise2(uv*2.2-time*.19)*.3
                +noise2(uv*5.3+time*.24)*.17+noise2(uv*12.)*.08;
        float density=smoothstep(.21,.73,f-.36*r)*(1.-smoothstep(.43,1.,r));
        float heat=exp(-age*(.53+.76*seed));
        vec3 ash=mix(vec3(.12,.105,.12),vec3(.82,.73,.63),f);
        vec3 ember=mix(vec3(.62,.09,.015),vec3(1.6,.96,.44),smoothstep(.24,.84,f));
        float fade=(1.-smoothstep(2.,10.,age))/(1.+age*.14);
        gl_FragColor=vec4(mix(ash,ember,heat),density*fade*.43*smoothstep(.02,.39,age));
      }`
  }))
  dust.renderOrder=5
  // Compile both shaders on the first frame, with a zero-size instance.
  let warm=false
  return {
    render(field:Debris,t:number,sun:T.Vector3,reduced:boolean,detail=1){
      uniforms.densityLimit.value=.36+detail*.2
      const count=field.rocks.length
      rocks.visible=dust.visible=count>0||!warm
      rocks.geometry.instanceCount=dust.geometry.instanceCount=count||1
      uniforms.sun.value.copy(sun)
      uniforms.motion.value=reduced ? .32 : 1
      if(!warm) params.setXY(0,11,0)
      warm=true
      slots.length=count
      if(!count) return
      let dirty=count
      let smoky=false
      const dt=t-field.epoch
      for(let i=0;i<count;i++){
        const rock=field.rocks[i],p=rock.position,v=rock.velocity
        if(slots[i]!==rock){
          slots[i]=rock
          dirty=Math.min(dirty,i)
          if(rock.source===1)tint.set(.8,.31,.15)
          else if(rock.source===2)tint.set(.14,.52,.87)
          else if(rock.source===3)tint.set(.25,.77,.84)
          else {
            palette.update(rock.source,rock.distance,field.seed)
            tint.copy(palette.pigment)
          }
          cuts[0].setXYZW(i,...rock.corners[0],rock.intensity)
          cuts[1].setXYZW(i,...rock.corners[1],rock.proximity)
          // Pack red and green into an exactly representable pair of bytes.
          cuts[2].setXYZW(i,...rock.corners[2],256*Math.round(tint.x*225)+Math.round(tint.y*225))
          cuts[3].setXYZW(i,...rock.corners[3],tint.z)
          cuts[4].setXYZW(i,...rock.offset,rock.size)
        }
        const age=t-rock.born
        centers.setXYZW(i,p[0]+v[0]*dt,p[1]+v[1]*dt,p[2]+v[2]*dt,rock.radius)
        params.setXY(i,age,rock.variation)
        if(age<10) smoky=true
      }
      if(dirty<count)for(const buffer of cuts){
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(dirty*4,(count-dirty)*4)
        buffer.needsUpdate=true
      }
      dust.visible=smoky
      for(const buffer of [centers,params]){
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0,count*buffer.itemSize)
        buffer.needsUpdate=true
      }
    },
    dispose(){
      for(const mesh of [rocks,dust]){
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
  }
}
