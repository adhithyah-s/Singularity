import type { Simulation } from '../core/simulation'
import type { PlanetEditor } from '../render/editor'
import type { Vector } from '../simulation/gravity'
import type { Spread } from './tracking'

export class Expansion {
  private output=document.querySelector<HTMLElement>('#scaleReadout')!
  private line=document.querySelector<HTMLElement>('#spanLine')!
  private timer=0
  private pivot?:Vector
  private requested=1
  owner?:'hands'|'wheel'
  constructor(private sim:Simulation,private editor:PlanetEditor,private draw:()=>void){}
  private apply(x:number,y:number,factor:number){
    if(this.sim.bodies.length<2){
      this.output.textContent='Add another body to scale'
      return
    }
    this.pivot??=this.editor.pivotAt(x,y)
    if(!this.pivot)return
    this.requested=Math.max(.5,Math.min(3,factor))
    this.sim.enqueue({type:'scale',pivot:this.pivot,factor:this.requested})
    this.draw()
  }
  refresh(){
    if(!this.owner||!this.sim.scaling)return
    const s=this.sim.scaleFactor
    const limit=s>this.requested+.0001
    this.output.dataset.limited=String(limit)
    this.output.textContent='System scale  '+s.toFixed(2)+'×'+(limit?' · Contact limit':'')
    if(this.owner==='wheel')this.requested=s
  }
  palms({a,b,progress,factor}:Spread){
    if(this.owner==='wheel')return
    this.owner='hands'
    this.output.hidden=this.line.hidden=false
    const x=(a.x+b.x)*innerWidth/2,y=(a.y+b.y)*innerHeight/2
    const dx=(b.x-a.x)*innerWidth,dy=(b.y-a.y)*innerHeight
    this.line.style.width=Math.hypot(dx,dy)+'px'
    this.line.style.transform='translate('+x+'px,'+y+'px) translateX(-50%) rotate('+Math.atan2(dy,dx)+'rad)'
    this.line.style.opacity=String(.35+.65*progress)
    if(progress<1)this.output.textContent='Hold palms steady'
    else this.apply(x,y,factor)
  }
  wheel(x:number,y:number,pixels:number){
    if(this.owner==='hands')return
    this.owner='wheel'
    this.output.hidden=false
    this.apply(x,y,this.requested*Math.exp(-Math.max(-.3,Math.min(.3,pixels*.0018))))
    clearTimeout(this.timer)
    this.timer=window.setTimeout(()=>this.end(),420)
  }
  end(cancel=false){
    if(!this.owner)return
    clearTimeout(this.timer)
    if(this.pivot)this.sim.enqueue({type:'endScale',cancel})
    this.pivot=this.owner=undefined
    this.requested=1
    this.output.hidden=this.line.hidden=true
    delete this.output.dataset.limited
    this.draw()
  }
}
