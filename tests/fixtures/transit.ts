import * as T from 'three'
import { horizonPass } from '../../src/render/horizon'
import { collisionStep,type Impact } from '../../src/simulation/collisions'
import { newBlackHole,newPlanet } from '../../src/simulation/placement'
import { origin } from '../../src/simulation/horizon'

// Color-key two spheres to measure the lens independently of the sky art.
export function transit(){
  const w=800,h=500
  const renderer=new T.WebGLRenderer()
  renderer.setSize(w,h)
  renderer.autoClear=false
  const gl=renderer.getContext()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,w/h,.05,300)
  camera.position.set(0,0,16)
  camera.updateMatrixWorld()
  const geometry=new T.SphereGeometry(1,48,24)
  const planet=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x00ff00}))
  const star=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x0000ff}))
  planet.scale.setScalar(.33)
  star.scale.setScalar(.24)
  star.position.set(0,5.9,-12)
  scene.add(planet,star)
  const map=new T.DataTexture(new Uint8Array([128,128,128,128]),1,1)
  map.needsUpdate=true
  const pass=horizonPass(map)
  const hole=newBlackHole(origin,4,[0,0,0])
  const body=newPlanet(hole,5,[hole.radius,0,0],600)
  body.velocity=[-1,4,0]
  const events:Impact[]=[]
  collisionStep([hole,body],1/120,0,e=>events.push(e))
  function draw(lens:boolean,time:number,impacts:Impact[]){
    pass.render(renderer,scene,camera,lens?hole:undefined,time,impacts,false)
    const pixels=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return pixels
  }
  function starY(data:Uint8Array){
    let sum=0,count=0
    for(let i=w*h*2;i<data.length;i+=4){
      if(data[i+2]>200&&data[i]<60){sum+=Math.floor(i/4/w);count++}
    }
    return count?sum/count:-1
  }
  let changed=0,foreground=0
  const green=(pixels:Uint8Array,i:number)=>pixels[i]<5&&pixels[i+1]>250&&pixels[i+2]<5
  for(const x of [-2,-1,0,1,2]){
    planet.position.set(x,0,5)
    const normal=draw(false,.6,[])
    const lensed=draw(true,.6,events)
    for(let i=0;i<normal.length;i+=4){
      if(green(normal,i)) foreground++
      if(green(normal,i)!==green(lensed,i)) changed++
    }
  }
  planet.visible=false
  const plain=starY(draw(false,7,[]))
  const cold=draw(true,7,[])
  const hot=draw(true,.25,events)
  const cooled=draw(true,7,events)
  const center=4*(w*h/2+w/2)
  const result={foreground,changed,plain,bent:starY(cold),
    black:hot[center]+hot[center+1]+hot[center+2],
    bright:hot.reduce((s,x,i)=>s+x-cold[i],0),
    residue:cooled.some((x,i)=>x!==cold[i]),error:gl.getError()}
  pass.dispose()
  geometry.dispose()
  star.material.dispose()
  planet.material.dispose()
  map.dispose()
  renderer.dispose()
  return result
}
