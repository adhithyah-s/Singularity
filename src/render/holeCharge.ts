import type { Simulation } from '../core/simulation'
import { chargeMs } from '../simulation/horizon'
import type { PlanetEditor } from './editor'

// Charging uses real time, even when the simulation clock is stopped.
export class HoleCharge {
  private ring=document.querySelector<HTMLElement>('#charge')!
  private start=0
  private x=0
  private y=0
  owner:number|'key'|'hand'|undefined
  constructor(private sim:Simulation,private editor:PlanetEditor,
    private notice:(message:string)=>void,private created:()=>void){}
  get active(){return this.owner!==undefined}
  begin(owner:number|'key'|'hand',x:number,y:number,now:number){
    if(this.active||this.editor.active) return
    const candidate=this.editor.holeAt(x,y)
    if(typeof candidate==='string'){this.notice(candidate);return}
    this.owner=owner
    this.start=now
    this.x=x
    this.y=y
    this.ring.hidden=false
    this.ring.style.left=x+'px'
    this.ring.style.top=y+'px'
    this.update(now)
  }
  update(now:number,confirmed=false){
    if(!this.active) return
    const progress=Math.max(0,Math.min(1,(now-this.start)/chargeMs))
    this.ring.style.setProperty('--sweep',360*progress+'deg')
    this.ring.style.setProperty('--shrink',String(1-.56*progress))
    // A stalled detector must never finish a gesture on animation time alone.
    if(progress<1||(this.owner==='hand'&&!confirmed)) return
    const candidate=this.editor.holeAt(this.x,this.y)
    this.cancel()
    if(typeof candidate==='string'){this.notice(candidate);return}
    this.sim.enqueue({type:'create',body:candidate})
    this.created()
  }
  release(owner:number|'key',now:number){
    if(owner!==this.owner) return
    this.update(now)
    this.cancel()
  }
  cancel(){
    this.owner=undefined
    this.ring.hidden=true
  }
}
