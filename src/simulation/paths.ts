import type { Body,Vector } from './gravity'
import type { SystemScale } from './scale'
import { collisionStep,type Impact } from './collisions'
import { balanceStar } from './placement'

export const ticksPerSecond=120
export const stride=ticksPerSecond/30
export const historyTicks=10*ticksPerSecond
export const forecastTicks=4*ticksPerSecond
const refreshTicks=ticksPerSecond/10
export const longHistory=15*ticksPerSecond
const capacity=longHistory/stride+1
const horizon=forecastTicks+refreshTicks

// Ring buffers hold completed samples. Extra forecast ticks let the endpoint
// advance smoothly while the solver refreshes at 10 Hz in simulation time.
export class Paths {
  trailTicks=historyTicks
  private past:Float64Array[]
  private ahead:Float64Array[]
  private epoch=-1
  private tick=0
  private impacts:Float64Array
  private contacts=new Map<number,Vector>()
  private lastCenter=new Map<number,number>()
  private captured=new Set<number>()
  private born:number[]
  scale?:SystemScale
  private cutoff=0
  clearHistory(){
    this.cutoff=this.tick
    const offset=3*(Math.floor(this.tick/stride)%capacity)
    for(let i=0;i<this.bodies.length;i++)this.past[i].set(this.bodies[i].position,offset)
  }
  historyStart(i:number){return Math.max(this.cutoff,this.start(i))}
  constructor(private bodies:Body[]){
    this.past=bodies.map(()=>new Float64Array(capacity*3))
    this.ahead=bodies.map(()=>new Float64Array((horizon+1)*3))
    this.impacts=new Float64Array(bodies.length)
    this.born=bodies.map(()=>0)
    this.record(0)
  }
  invalidate(){this.epoch=-1}
  remove(index:number){
    this.past.splice(index,1)
    this.born.splice(index,1)
    this.invalidate()
  }
  start(i:number){return this.born[i]??this.tick}
  // Read only completed samples, newest first, in the moving hole's frame.
  // A newly dropped body has no prior approach to stretch.
  approach(i:number,hole:number){
    const tail:Vector[]=[]
    const earliest=Math.max(this.historyStart(i),this.historyStart(hole),this.tick-ticksPerSecond*.8)
    for(let t=this.tick-this.tick%stride;t>=earliest;t-=stride){
      const index=3*((t/stride)%capacity)
      const p=this.past[i],h=this.past[hole]
      tail.push([p[index]-h[index],p[index+1]-h[index+1],p[index+2]-h[index+2]])
    }
    return tail
  }
  restart(i:number,tick=this.tick){
    this.invalidate()
    this.born[i]=tick
    const data=this.past[i]??=new Float64Array(capacity*3)
    for(let k=0;k<capacity;k++) data.set(this.bodies[i].position,k*3)
  }
  record(tick:number){
    this.tick=tick
    if(tick===0){
      this.cutoff=0
      this.invalidate()
      this.past=this.bodies.map(()=>new Float64Array(capacity*3))
      this.born.length=this.bodies.length
      this.born.fill(0)
    }
    if(tick%stride===0){
      const offset=3*((tick/stride)%capacity)
      for(let i=0;i<this.bodies.length;i++) this.past[i].set(this.bodies[i].position,offset)
    }
  }
  private preview=false
  refresh(candidate?:Body,balance=false){
    if(!candidate&&!this.preview&&this.epoch>=0 && this.tick-this.epoch<refreshTicks) return
    this.preview=!!candidate
    this.epoch=this.tick
    const copy=structuredClone(this.bodies)
    if(candidate){
      const i=copy.findIndex(b=>b.id===candidate.id)
      const draft=structuredClone(candidate)
      if(balance)balanceStar(copy,draft)
      copy[i<0?copy.length:i]=draft
    }
    while(this.ahead.length<copy.length) this.ahead.push(new Float64Array((horizon+1)*3))
    if(this.impacts.length<copy.length) this.impacts=new Float64Array(copy.length)
    this.impacts.fill(Infinity)
    this.contacts.clear()
    this.lastCenter.clear()
    this.captured.clear()
    const slots=new Map(copy.map((b,i)=>[b.id,i]))
    const onImpact=(event:Impact)=>{
      const ids=event.kind==='shatter'?event.planets:[event.survivor,event.absorbed]
      for(const id of ids){
        const i=slots.get(id)!
        if(event.kind==='shatter'||id===event.absorbed){
          this.lastCenter.set(i,this.epoch+Math.max(0,Math.ceil(event.time*ticksPerSecond)-1))
        }
        if(this.impacts[i]!==Infinity) continue
        if(event.kind==='capture'&&event.absorbed===id) this.captured.add(i)
        this.impacts[i]=this.epoch+event.time*ticksPerSecond
        this.contacts.set(i,event.contact)
      }
    }
    for(let k=0;k<=horizon;k++){
      if(k) collisionStep(copy,1/ticksPerSecond,(k-1)/ticksPerSecond,onImpact)
      for(const b of copy){
        const i=slots.get(b.id)!
        // A star can absorb another body and keep moving. Its surface contact
        // ends its own forecast, but satellites still need its future center.
        this.ahead[i].set(b.position,3*k)
      }
    }
  }
  impactTick(i:number){return this.impacts[i]}
  captureTick(i:number){return this.captured.has(i)?this.impacts[i]:Infinity}
  point(i:number,t:number,out:Float32Array|Float64Array,index:number,center=false){
    t=Math.max(0,t)
    if(center)t=Math.min(t,this.lastCenter.get(i)??Infinity)
    // Rendering seconds converted back to ticks can land a few ulps
    // behind the current state. A forming planet has no history yet.
    const future=t>=this.tick-1e-8||!this.past[i]
    if(future) t=Math.max(t,this.tick)
    const data=future?this.ahead[i]:this.past[i]
    const k=future?Math.min(horizon,t-this.epoch):t/stride
    const a=Math.floor(k), f=k-a
    const last=!future && (a+1)*stride>this.tick
    const lo=(future?a:a%capacity)*3
    const hi=(future?Math.min(a+1,horizon):(a+1)%capacity)*3
    const stop=future&&!center?this.impacts[i]-this.epoch-a:Infinity
    const contact=stop<=1?this.contacts.get(i):undefined
    if(contact&&stop<=0){
      out.set(contact,index)
      return
    }
    const mix=last?f*stride/(this.tick-a*stride):future&&stop>0&&stop<1?Math.min(1,f/stop):f
    for(let j=0;j<3;j++){
      let x=data[lo+j]
      let y=last?this.bodies[i].position[j]:contact?contact[j]:data[hi+j]
      if(!future&&this.scale){
        const pivot=this.scale.pivot[j]
        x=pivot+(x-pivot)*this.scale.factor
        if(!last)y=pivot+(y-pivot)*this.scale.factor
      }
      out[index+j]=x+(y-x)*mix
    }
  }
}
