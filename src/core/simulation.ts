import { Paths, ticksPerSecond } from '../simulation/paths'
import { leapfrog, type Body, type Vector } from '../simulation/gravity'
import { balanceStar,impactPair,maxBodies,placementError,replayLimit } from '../simulation/placement'
import { collisionStep,type Impact } from '../simulation/collisions'
import { Debris } from '../simulation/debris'
import { SystemScale } from '../simulation/scale'
import { collapse,shellLife,type Supernova } from '../simulation/supernova'
export type { Body } from '../simulation/gravity'

export { ticksPerSecond }
export const speeds=[.25,.5,1,2] as const
export type Action=Exclude<Command,{type:'reset'|'toggle'|'pause'|'speed'|'stage'}>
export type Recorded={tick:number,action:Action}
export type Contact={tick:number,kind:Impact['kind'],ids:number[]}
export type Timeline={commands:Recorded[],events:Contact[],snapshot:{tick:number,bodies:Body[]}}
const maxSteps=8
export type Command=
  | {type:'pause', value:boolean}
  | {type:'toggle'}
  | {type:'speed', step:1|-1}
  | {type:'reset'}
  | {type:'create',body:Body,balance?:true}
  | {type:'removeHole'}
  | {type:'stage'}
  | {type:'supernova',id:number}
  | {type:'scale',pivot:Vector,factor:number}
  | {type:'endScale',cancel:boolean}
  | {type:'hold',id:number}
  | {type:'release',body:Body,balance?:true}
  | {type:'cancel'}
  | {type:'velocity', id:number, value:Vector}

// No camera, DOM or graphics dependencies. Only completed ticks change bodies.
// Sample between two complete states without advancing the authoritative clock.
export class Simulation {
  private initial:Body[]
  private firstId=0
  private pending:Command[]=[]
  readonly commands:Recorded[]=[]
  readonly events:Contact[]=[]
  skySeed:number
  bodyLimit=maxBodies
  private playback?:Timeline
  private cursor=0
  get replaying(){return !!this.playback}
  get editing(){return this.held>=0||this.scaling}
  private log(action:Action){
    const last=this.commands.at(-1)
    if(action.type==='scale'&&last?.action.type==='scale'){
      last.action.factor=action.factor
      return
    }
    this.commands.push({tick:this.steps,action:structuredClone(action)})
  }
  stopReplay(){
    if(!this.playback)return
    this.playback=undefined
    if(this.held>=0){this.held=-1;this.log({type:'cancel'})}
  }
  private seeking=false
  play(tape:Timeline,seek=false){
    this.seeking=seek
    this.playback=tape
    this.cursor=0
    this.stopped=false
    this.readTick()
  }
  private readTick(){
    const tape=this.playback
    if(!tape)return
    while(tape.commands[this.cursor]?.tick===this.steps)
      this.pending.push(structuredClone(tape.commands[this.cursor++].action))
    if(this.pending.length)this.applyCommands()
    if(this.steps===tape.snapshot.tick){
      this.playback=undefined
      this.stopped=true
      this.remainder=0
    }
  }
  // Used in the validation worker. No wall clock or render dependencies.
  checkReplay(tape:Timeline){
    this.play(tape)
    while(this.playback){this.advance();this.readTick()}
  }
  private lastMs:number|undefined
  private remainder=0
  private speedIndex=2
  private steps=0
  private stopped=false
  readonly bodies:Body[]
  readonly paths:Paths
  private readonly next:Body[]
  private readonly samples:Body[]
  private stale=true
  resets=0
  readonly impacts:Impact[]=[]
  readonly outbursts:Supernova[]=[]
  readonly debris:Debris
  nextId=0
  revision=0
  private add(body:Body){
    this.bodies.push(body)
    this.samples.push(structuredClone(body))
    this.next.push(structuredClone(body))
    this.paths.restart(this.bodies.length-1)
    this.nextId++
    this.revision++
  }
  canStage(){
    if(!this.bodies.length||this.bodies.length+2>this.bodyLimit) return false
    return impactPair(this.bodies[0],this.nextId).every(b=>!placementError(this.bodies,b,-1,this.bodyLimit))
  }
  // While held, the authoritative body stays intact for cancellation.
  // The renderer moves a draft and the remaining bodies continue to orbit.
  private held=-1
  canHold(body:Body|undefined){
    return !!body&&!body.hole&&(body.id!==0||this.bodies.some(b=>b.hole))
  }
  private removeSlot(slot:number,removeBody:boolean){
    if(removeBody) this.bodies.splice(slot,1)
    this.samples.splice(slot,1)
    this.next.splice(slot,1)
    this.paths.remove(slot)
  }
  private commitImpact=(event:Impact)=>{
    if(event.kind==='capture'){
      const incoming=this.samples.findIndex(b=>b.id===event.absorbed)
      const hole=this.samples.findIndex(b=>b.id===event.survivor)
      event.approach=this.paths.approach(incoming,hole)
    }
    this.impacts.push(event)
    this.events.push({tick:this.steps+1,kind:event.kind,
      ids:event.kind==='shatter'?[...event.planets]:[event.survivor,event.absorbed]})
    if(event.kind==='shatter') this.debris.shatter(event,this.bodies)
    this.revision++
  }
  private advance(){
    const active=this.held<0?this.bodies:this.bodies.filter(b=>b.id!==this.held)
    const previous=this.impacts.length
    collisionStep(active,1/ticksPerSecond,this.steps/ticksPerSecond,this.commitImpact)
    this.steps++
    this.debris.advance(active,this.steps/ticksPerSecond)
    if(this.impacts.length!==previous){
      const hits=this.impacts.slice(previous)
      for(const event of hits){
        const removed=event.kind==='shatter'?event.planets:[event.absorbed]
        for(const id of removed){
          const slot=this.samples.findIndex(b=>b.id===id)
          this.removeSlot(slot,active!==this.bodies)
        }
      }
      for(const event of hits){
        if(event.kind==='shatter') continue
        const i=this.bodies.findIndex(b=>b.id===event.survivor)
        if(i<0) continue
        this.samples[i]=structuredClone(this.bodies[i])
        this.next[i]=structuredClone(this.bodies[i])
        // A small accretion event preserves the moving star's trail and the
        // history used to draw its satellites in that star's frame.
        if(event.kind!=='merge'||event.absorbedStar)this.paths.restart(i,this.steps)
      }
    }
    this.paths.record(this.steps)
    while(this.impacts.length&&this.impacts[0].time<this.seconds-6) this.impacts.shift()
    while(this.outbursts.length&&this.outbursts[0].time+shellLife<this.seconds)this.outbursts.shift()
  }

  constructor(public seed:number, initial:Body[]=[], paused=false){
    this.skySeed=seed
    this.debris=new Debris(seed)
    this.initial=structuredClone(initial)
    this.bodies=structuredClone(initial)
    this.nextId=Math.max(-1,...initial.map(b=>b.id))+1
    this.paths=new Paths(this.bodies)
    this.next=structuredClone(initial)
    this.samples=structuredClone(initial)
    this.stopped=paused
  }
  // A scene change is atomic. Keep the arrays referenced by the renderer,
  // but drop even commands submitted earlier in this animation frame.
  load(seed:number,initial:Body[],paused:boolean){
    this.pending.length=0
    this.seed=seed
    this.initial=structuredClone(initial)
    this.firstId=4 // IDs 0–3 are reserved for the original Sun and planets.
    this.stopped=paused
    this.enqueue({type:'reset'})
    this.applyCommands()
  }
  get tick(){return this.steps}
  get paused(){return this.stopped}
  get scaling(){return this.paths.scale!==undefined}
  get scaleFactor(){return this.paths.scale?.factor??1}
  get speed(){return speeds[this.speedIndex]}
  get seconds(){return (this.steps+this.remainder)/ticksPerSecond}

  // Reuse the buffers for all render frames, including sub-tick slow motion.
  sample():readonly Body[]{
    if(this.stale){
      for(let i=0;i<this.bodies.length;i++){
        const body=this.bodies[i], next=this.next[i]
        for(let k=0;k<3;k++){
          next.position[k]=body.position[k]
          next.velocity[k]=body.velocity[k]
        }
      }
      // Interpolation is read-only. Only committed ticks can emit an impact.
      leapfrog(this.held<0?this.next:this.next.filter(b=>b.id!==this.held),1/ticksPerSecond)
      this.stale=false
    }
    for(let i=0;i<this.bodies.length;i++){
      const a=this.bodies[i], b=this.next[i], out=this.samples[i]
      for(let k=0;k<3;k++){
        out.position[k]=a.position[k]+(b.position[k]-a.position[k])*this.remainder
        out.velocity[k]=a.velocity[k]+(b.velocity[k]-a.velocity[k])*this.remainder
      }
    }
    return this.samples
  }

  enqueue(command:Command){
    if(!['toggle','pause','speed'].includes(command.type))this.stopReplay()
    this.pending.push(structuredClone(command))
  }

  // The next frame establishes a new time origin after suspension.
  suspend(){this.lastMs=undefined}

  private applyCommands(){
    this.stale=true
    for(const cmd of this.pending){
      if(this.scaling&&!['scale','endScale','pause','toggle','reset','speed'].includes(cmd.type))continue
      switch(cmd.type){
        case 'scale': {
          if(this.held>=0||this.bodies.length<2||!cmd.pivot.every(Number.isFinite))break
          this.paths.scale??=new SystemScale(this.bodies,this.debris.rocks,cmd.pivot)
          this.paths.scale.apply(cmd.factor)
          this.log({...cmd,factor:this.scaleFactor})
          this.paths.invalidate()
          break
        }
        case 'endScale':
          if(this.scaling){
            this.log(cmd)
            if(cmd.cancel)this.paths.scale!.apply(1)
            else if(this.scaleFactor!==1)this.paths.clearHistory()
            this.paths.scale=undefined
            this.paths.invalidate()
            this.suspend()
          }
          break
        case 'toggle':
        case 'pause':
          this.stopped=cmd.type==='toggle'?!this.stopped:cmd.value
          this.suspend()
          break
        case 'speed':
          this.speedIndex=Math.max(0,Math.min(speeds.length-1,this.speedIndex+cmd.step))
          break
        case 'velocity': {
          const body=this.bodies.find(item=>item.id===cmd.id)
          if(body){body.velocity=cmd.value;this.log(cmd)}
          this.paths.invalidate()
          break
        }
        case 'create': {
          const body=cmd.body
          if(placementError(this.bodies,body,-1,this.playback?replayLimit:this.bodyLimit)||body.id!==this.nextId) break
          this.log(cmd)
          if(cmd.balance) balanceStar(this.bodies,body,this.debris.rocks)
          this.add(body)
          break
        }
        case 'removeHole': {
          const slot=this.bodies.findIndex(b=>b.hole)
          if(slot<0) break
          if(this.bodies[slot].id===this.held) this.held=-1
          this.log(cmd)
          this.removeSlot(slot,true)
          this.revision++
          break
        }
        case 'supernova': {
          const i=this.bodies.findIndex(b=>b.id===cmd.id)
          const star=this.bodies[i]
          if(!star?.star||star.neutron||this.held>=0)break
          this.outbursts.push(collapse(star,this.steps/ticksPerSecond))
          this.next[i]=structuredClone(star)
          this.samples[i]=structuredClone(star)
          this.paths.invalidate()
          this.log(cmd)
          this.revision++
          break
        }
        case 'stage': {
          if(this.canStage()) for(const b of impactPair(this.bodies[0],this.nextId)){
            this.log({type:'create',body:b})
            this.add(b)
          }
          break
        }
        case 'hold':
          if(this.canHold(this.bodies.find(b=>b.id===cmd.id))){this.held=cmd.id;this.log(cmd)}
          this.paths.invalidate()
          break
        case 'release': {
          const body=cmd.body
          const slot=this.bodies.findIndex(b=>b.id===this.held)
          const saved=this.bodies[slot]
          if(saved&&body.id===this.held&&!placementError(this.bodies,body,this.held)){
            this.log(cmd)
            if(cmd.balance&&saved.star) balanceStar(this.bodies,body,this.debris.rocks)
            saved.position=body.position
            saved.velocity=body.velocity
            this.paths.restart(slot)
          }else if(this.held>=0)this.log({type:'cancel'})
          this.held=-1
          this.paths.invalidate()
          break
        }
        case 'cancel':
          if(this.held>=0)this.log(cmd)
          this.held=-1
          this.paths.invalidate()
          break
        case 'reset':
          this.playback=undefined
          this.commands.length=this.events.length=0
          this.paths.scale=undefined
          this.held=-1
          this.resets++
          this.revision++
          this.impacts.length=0
          this.outbursts.length=0
          this.debris.clear(this.seed)
          this.nextId=Math.max(this.firstId-1,...this.initial.map(b=>b.id))+1
          this.steps=this.remainder=0
          this.speedIndex=2
          this.bodies.splice(0,this.bodies.length,...structuredClone(this.initial))
          this.samples.splice(0,this.samples.length,...structuredClone(this.initial))
          this.next.splice(0,this.next.length,...structuredClone(this.initial))
          this.paths.record(0)
          this.suspend()
          // This is a new run. Discard requests queued for the previous one.
          this.pending.length=0
          return
      }
    }
    this.pending.length=0
  }

  frame(nowMs:number){
    if(this.pending.length) this.applyCommands()
    // Rebuild trails and debris for shared links in bounded slices.
    if(this.seeking&&this.playback&&!this.paused){
      const deadline=performance.now()+5
      do{
        this.advance()
        this.stale=true
        this.readTick()
      }while(this.playback&&performance.now()<deadline)
      this.suspend()
      return
    }
    const elapsed=this.lastMs===undefined?0:nowMs-this.lastMs
    this.lastMs=nowMs
    if(this.paused || this.scaling || elapsed<=0 || elapsed>250) return
    const due=this.remainder+elapsed*this.speed*ticksPerSecond/1000
    // Account for roundoff when the last render frame exactly spans a tick.
    const whole=Math.floor(due+1e-9)
    this.remainder=Math.max(0,due-whole)
    const count=Math.min(whole,maxSteps)
    for(let i=0;i<count;i++){
      this.advance()
      this.stale=true
      if(this.playback){
        this.readTick()
        if(!this.playback)break
      }
    }
  }
}
