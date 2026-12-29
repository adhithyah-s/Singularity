import * as T from 'three'
import type { Simulation } from '../core/simulation'
import { contactRadius,type Body,type Vector } from '../simulation/gravity'
import { primary } from '../simulation/horizon'
import { bodyName,displayRadius,dominantStar,growth,holdMs,newBlackHole,newPlanet,newStar,placementError,temperature } from '../simulation/placement'
import { launch,Sweep,throwThreshold } from '../simulation/throw'

type Aim=Pick<PointerEvent,'clientX'|'clientY'|'timeStamp'|'pointerId'|'pointerType'>
export class PlanetEditor {
  handThrows=0
  lastThrow=-1
  handFrozen=false
  resumeHand(gap:number){
    this.start+=gap
    this.sweep=new Sweep(true)
    this.handFrozen=false
  }
  tool:'planet'|'star'='planet'
  private ray=new T.Raycaster()
  private plane=new T.Plane()
  followedStar=-1
  private placementStar=-1
  private placementCenter=new T.Vector3()
  private placementEye=new T.Vector3()
  get followingPlacement(){return this.placementStar>=0}
  private point=new T.Vector3()
  private offset=new T.Vector3()
  private eased=new T.Vector3()
  private projected=new T.Vector3()
  private targetCenter=new T.Vector3()
  private sweep=new Sweep()
  private last=0
  private moved=false
  private origin=new T.Vector2()
  private assist=document.querySelector<HTMLButtonElement>('#assist')!
  private heldId=-1
  get grabbed(){return this.heldId<0?-1:this.sim.bodies.findIndex(b=>b.id===this.heldId)}
  cursor=new T.Vector3()
  get assisted(){return this.assist.getAttribute('aria-pressed')==='true'}
  toggleAssist(){
    const on=!this.assisted
    this.assist.setAttribute('aria-pressed',String(on))
    this.assist.querySelector('span')!.textContent=on?'On':'Off'
  }
  private ndc=new T.Vector2()
  private meter=document.querySelector<HTMLElement>('#mass')!
  private status=document.querySelector<HTMLElement>('#editStatus')!
  private notice=0
  private start=0
  private x=0
  private y=0
  private error=''
  pointer=-1
  settling=false
  reduced:{readonly matches:boolean}=matchMedia('(prefers-reduced-motion: reduce)')
  draft?:Body
  balance=false
  progress=0
  constructor(private canvas:HTMLCanvasElement,readonly camera:T.PerspectiveCamera,private sim:Simulation){}
  get active(){return this.pointer!==-1}

  hit(e:Aim){
    return this.hitAt(e.clientX,e.clientY,e.pointerType==='mouse'?10:18)
  }
  private hitAt(x:number,y:number,padding:number,skip=-1){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    let best=-1,depth=Infinity
    const states=this.sim.sample()
    for(let i=0;i<states.length;i++){
      if(i===skip) continue
      const b=states[i]
      const p=this.projected.fromArray(b.position).applyMatrix4(this.camera.matrixWorldInverse)
      const z=-p.z
      if(z<=0||z>=depth) continue
      const radius=displayRadius(b)*h*this.camera.projectionMatrix.elements[5]/(2*z)
      p.applyMatrix4(this.camera.projectionMatrix)
      const distance=Math.hypot(x-(1+p.x)*w/2,y-(1-p.y)*h/2)
      if(distance<=Math.max(padding,radius+2)){
        best=i
        depth=z
      }
    }
    return best
  }
  hover(e:PointerEvent){
    const body=this.sim.bodies[this.hit(e)]
    this.canvas.classList.toggle('planetHit',this.sim.canHold(body))
  }

  pivotAt(x:number,y:number):Vector|undefined{
    const host=primary(this.sim.bodies)
    this.ndc.set(2*x/this.canvas.clientWidth-1,1-2*y/this.canvas.clientHeight)
    this.ray.setFromCamera(this.ndc,this.camera)
    const center=this.sim.bodies.find(b=>b.id===this.followedStar)??host
    this.plane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(this.projected),this.targetCenter.fromArray(center.position))
    if(this.ray.ray.intersectPlane(this.plane,this.point))return this.point.toArray() as Vector
  }
  holeAt(x:number,y:number):Body|string{
    if(this.hitAt(x,y,0)>=0) return 'Choose empty space'
    const point=this.pivotAt(x,y)
    if(!point)return 'Choose empty space'
    const hole=newBlackHole(primary(this.sim.bodies),this.sim.nextId,point)
    return placementError(this.sim.bodies,hole,-1,this.sim.bodyLimit)||hole
  }

  private project(e:Aim){
    this.x=e.clientX
    this.y=e.clientY
    this.ndc.set(2*this.x/this.canvas.clientWidth-1,1-2*this.y/this.canvas.clientHeight)
    this.ray.setFromCamera(this.ndc,this.camera)
    // Measure the sweep in the original camera frame. A star moving under
    // a stationary pointer must never count as a throw.
    if(this.followingPlacement)this.ray.ray.origin.copy(this.placementEye)
    return this.ray.ray.intersectPlane(this.plane,this.point)
  }
  begin(e:Aim){
    const hit=this.hit(e)
    const normal=this.camera.getWorldDirection(new T.Vector3())
    const states=this.sim.sample(),body=states[hit]
    if(body?.hole) return
    let anchor=body??primary(states)
    // A companion can be far in front of or behind the Sun after a merger.
    // Compare the pull on each star's own depth plane before fixing the drag plane.
    const placing=!body&&this.tool==='planet'&&this.assisted
    const followed=placing?states.find(b=>b.id===this.followedStar&&b.star):undefined
    if(followed)anchor=followed
    else if(placing){
      this.ndc.set(2*e.clientX/this.canvas.clientWidth-1,1-2*e.clientY/this.canvas.clientHeight)
      this.ray.setFromCamera(this.ndc,this.camera)
      let strongest=0
      for(const star of states){
        if(!star.star&&!star.hole)continue
        const center=this.targetCenter.fromArray(star.position)
        this.plane.setFromNormalAndCoplanarPoint(normal,center)
        if(!this.ray.ray.intersectPlane(this.plane,this.point))continue
        const pull=star.mass/Math.max(star.radius**2,center.distanceToSquared(this.point))
        if(pull>strongest){anchor=star;strongest=pull}
      }
    }
    const center=new T.Vector3().fromArray(anchor.position)
    this.plane.setFromNormalAndCoplanarPoint(normal,center)
    if(!this.project(e)) return
    if(followed){
      this.placementStar=followed.id
      this.placementCenter.copy(center)
      this.placementEye.copy(this.camera.position)
    }
    this.heldId=this.sim.canHold(body)?body.id:-1
    this.moved=false
    this.origin.set(this.x,this.y)
    this.offset.set(0,0,0)
    if(this.grabbed>=0){
      this.offset.copy(center).sub(this.point)
      this.sim.enqueue({type:'hold',id:this.heldId})
    }
    this.cursor.copy(this.point)
    this.eased.copy(this.point).add(this.offset)
    this.last=e.timeStamp
    this.sweep=new Sweep(e.pointerType==='hand')
    this.sweep.add(this.point.toArray(),e.timeStamp)
    this.pointer=e.pointerId
    this.start=e.timeStamp
    if(e.pointerId>=0)this.canvas.setPointerCapture(e.pointerId)
    this.status.hidden=true
    this.canvas.dataset.edit=this.grabbed>=0?'held':'forming'
  }
  move(e:Aim){
    if(!this.project(e)) return
    this.cursor.copy(this.point)
    if(Math.hypot(this.x-this.origin.x,this.y-this.origin.y)>3) this.moved=true
    this.sweep.add(this.point.toArray(),e.timeStamp)
  }
  update(time:number){
    if(!this.active||this.handFrozen) return
    const age=time-this.start
    if(this.grabbed<0&&age<holdMs) return
    this.progress=growth(age)
    const bodies=this.sim.bodies
    const held=this.grabbed>=0
    const dt=Math.max(0,time-this.last)
    this.last=Math.max(this.last,time)
    this.eased.lerp(this.projected.copy(this.point).add(this.offset),held?1-Math.exp(-dt/38):1)
    if(this.followingPlacement){
      const star=bodies.find(b=>b.id===this.placementStar)
      if(!star){this.cancel();return}
      this.eased.add(this.projected.fromArray(star.position).sub(this.placementCenter))
    }
    const position=this.eased.toArray() as Vector
    const create=this.tool==='star'?newStar:newPlanet
    this.draft=held?{...bodies[this.grabbed],position}:create(primary(bodies),this.sim.nextId,position,age)
    // A deliberate drop on a visible planet reaches its depth. Free
    // motion still uses true 3D contact, regardless of camera angle.
    const target=held&&this.moved?this.hitAt(this.x,this.y,0,this.grabbed):-1
    if(target>=0){
      const other=bodies[target]
      const toward=this.projected.fromArray(bodies[this.grabbed].position)
        .sub(this.targetCenter.fromArray(other.position)).normalize()
      const separation=contactRadius(other,this.draft)*.999999
      for(let k=0;k<3;k++) position[k]=other.position[k]+toward.getComponent(k)*separation
    }
    const host=dominantStar(bodies,this.draft)
    const assisted=launch(host,this.draft,this.sweep.velocity(time),!!host.mass&&this.assisted&&target<0)
    this.balance=assisted&&!!this.draft.star
    this.error=placementError(bodies,this.draft,this.heldId,this.sim.bodyLimit)
    this.meter.hidden=false
    this.meter.dataset.invalid=String(!!this.error)
    this.meter.dataset.star=String(!!this.draft.star)
    this.meter.style.setProperty('--fill',(held?360:this.progress*360)+'deg')
    this.meter.style.transform='translate3d('+this.x+'px,'+this.y+'px,0)'
    const speed=Math.hypot(...this.draft.velocity)
    const assistLabel=host.id?'Orbit '+bodyName(host.id,host.star,host.hole):this.balance?'Binary orbit':'Orbit assist'
    const result=bodies[target]?.hole?'Capture by black hole':target>=0?'Impact with '+bodyName(bodies[target].id,bodies[target].star):assisted?assistLabel:speed.toFixed(1)+' u/s'
    const text=this.meter.querySelector('span')!
    const mass=this.draft.neutron?'Neutron star · '+(this.draft.mass/100).toFixed(2)+' M☉':
      this.draft.star?(this.draft.mass/100).toFixed(2)+' M☉ · '+temperature(this.draft.mass)+' K':'Mass '+this.draft.mass.toFixed(5)
    text.textContent=this.error||((held?'':mass+' · ')+result)
    text.style.left=(T.MathUtils.clamp(this.x,120,this.canvas.clientWidth-120)-this.x)+'px'
    const gap=this.draft.star?65:44
    const above=this.y>this.canvas.clientHeight-150
    text.style.top=(above?-gap-30:gap)+'px'
    const tip=this.meter.querySelector('small')!
    tip.style.left=text.style.left
    tip.style.top=(above?-gap-53:gap+25)+'px'
    tip.textContent=this.error||target>=0?'':assisted?'Release to orbit · Sweep to launch':
      held?'Sweep to throw · Esc to cancel':'Hold to grow · Sweep to launch'
  }
  get preview(){return this.error?undefined:this.draft}
  end(e:Aim){
    if(e.pointerType!=='hand')this.move(e)
    this.update(e.timeStamp)
    let released=-1
    if(this.draft && !this.error && (this.grabbed<0||this.moved)){
      // Measure the actual sweep before orbit assist can replace its speed.
      this.lastThrow=Math.hypot(...this.sweep.velocity(e.timeStamp))>=throwThreshold?this.draft.id:-1
      if(e.pointerType==='hand'&&this.grabbed<0&&!this.draft.star&&this.lastThrow>=0)this.handThrows++
      released=this.grabbed
      this.sim.enqueue({type:this.grabbed<0?'create':'release',body:this.draft,...(this.balance?{balance:true}:{})})
      this.heldId=-1
    }else if(this.error){
      this.status.textContent=this.error
      this.status.hidden=false
      clearTimeout(this.notice)
      this.notice=window.setTimeout(()=>this.status.hidden=true,1800)
    }
    this.cancel()
    return released
  }
  cancel(){
    this.handFrozen=false
    this.placementStar=-1
    const id=this.pointer
    if(this.grabbed>=0) this.sim.enqueue({type:'cancel'})
    this.heldId=-1
    this.pointer=-1
    this.draft=undefined
    this.balance=false
    this.error=''
    this.meter.hidden=true
    delete this.canvas.dataset.edit
    this.canvas.classList.remove('planetHit')
    if(id>=0&&this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id)
  }
  clearNotice(){clearTimeout(this.notice);this.status.hidden=true}
  dispose(){this.cancel();this.clearNotice()}
}
