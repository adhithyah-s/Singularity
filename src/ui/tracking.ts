type Point={x:number,y:number}
type Hand={points:Point[],side?:string}
export type Sample={dim?:boolean,time:number,width:number,height:number,hands:Hand[]}
export type Spread={a:Point,b:Point,progress:number,factor:number}
type Gesture=Point & {time:number,action:'start'|'move'|'end',releasePending:boolean,
  spread?:Spread,fist?:'begin'|'hold',blocked?:boolean}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const mid=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

// Keep one owner using both wrist and palm. Handedness is only a tie-breaker.
export class Tracker {
  private owner?:{wrist:Point,palm:Point,side?:string}
  private cursor?:Point
  private velocity={x:0,y:0}
  private last=-Infinity
  private since=-1
  private armed=false
  private fistReady=false
  private fistStart=-1
  private fistPalm?:Point
  private pair?:{a:Point,b:Point,start:number,span:number,smoothed:number,side?:string}
  private close=.28
  private open=.42
  private minimum=1
  calibrating=false
  closed=false
  reset(){
    this.owner=this.cursor=undefined
    this.velocity.x=this.velocity.y=0
    this.last=-Infinity
    this.since=-1
    this.fistReady=false
    this.fistStart=-1
    this.fistPalm=undefined
    this.pair=undefined
    this.armed=this.closed=this.calibrating=false
  }
  calibrate(){this.reset();this.calibrating=true;this.minimum=1}
  read({time,width,height,hands}:Sample):Gesture|undefined{
    if(time<=this.last||width<=0||height<=0)return
    if(time-this.last>200&&this.last!==-Infinity)this.reset()
    const choices=hands.flatMap(({points,side})=>{
      if(points.length!==21||points.some(p=>!Number.isFinite(p.x+p.y)))return []
      const p=points.map(v=>({x:v.x*width,y:v.y*height}))
      const size=distance(p[5],p[17])
      if(size<width*.045)return []
      const wrist=p[0],palm=mid(p[5],p[17])
      const score=this.owner?(distance(wrist,this.owner.wrist)+distance(palm,this.owner.palm))/(2*width)
        +(side!==this.owner.side ? .035 : 0):-size/width
      const curled=[12,16,20].every(i=>distance(wrist,p[i])<distance(wrist,p[i-2]))
      const fingers=[8,12,16,20]
      const fist=curled&&fingers.every(i=>distance(wrist,p[i])+.025*size<distance(wrist,p[i-2])
        &&distance(wrist,p[i])<distance(wrist,p[i-3])+.5*size)
      const spread=fingers.every(i=>distance(wrist,p[i])>distance(wrist,p[i-2])+.08*size)
      const tip=mid(p[4],p[8])
      if(tip.x<0||tip.x>width||tip.y<0||tip.y>height)return []
      return [{wrist,palm,side,score,curled,fist,spread,tip,size,ratio:distance(p[4],p[8])/size}]
    }).sort((a,b)=>a.score-b.score)
    if(!this.closed&&!this.calibrating&&choices.length===2&&
      (this.pair||choices.every(h=>h.spread&&h.ratio>this.open))){
      this.armed=this.fistReady=false
      this.fistStart=this.since=-1
      const [left,right]=choices.sort((a,b)=>a.palm.x-b.palm.x)
      const a=mid(left.wrist,left.palm),b=mid(right.wrist,right.palm)
      const span=distance(a,b)
      const old=this.pair
      // Reject crossed identities and close approaches before the ratio flips.
      const crossed=old&&(Math.max(distance(old.a,a),distance(old.b,b))>width*.18||
        (old.side&&right.side===old.side&&left.side!==old.side))
      if(crossed||b.x-a.x<Math.max(width*.08,(left.size+right.size)*.48)||
        !choices.every(h=>h.spread&&h.ratio>this.open)){
        this.pair=undefined
        this.owner=undefined
        return
      }
      const pair=this.pair??={a,b,start:time,span,smoothed:span,side:left.side}
      const progress=Math.min(1,(time-pair.start)/250)
      if(progress<1)pair.span=pair.smoothed=span
      const dt=time-this.last
      pair.smoothed+=(span-pair.smoothed)*(1-Math.exp(-dt/48))
      pair.a=a
      pair.b=b
      this.last=time
      const normalized=(p:Point)=>({x:1-p.x/width,y:p.y/height})
      const ratio=pair.smoothed/pair.span
      const spread:Spread={a:normalized(a),b:normalized(b),progress,factor:Math.abs(ratio-1)<.018?1:ratio}
      return {...mid(spread.a,spread.b),time,action:'move' as const,spread,releasePending:false}
    }
    if(this.pair){
      this.reset()
      return
    }
    const hand=choices[0]
    if(!hand||hand.score>.19||(choices[1]&&this.owner&&choices[1].score-hand.score<.04)){
      this.since=-1
      this.fistStart=-1
      this.fistReady=false
      return
    }
    const dt=Math.max(1,time-this.last)
    this.last=time
    this.owner=hand
    // A pinch owns its release. Only an extended hand can arm a new fist.
    if(!this.closed&&!this.calibrating&&choices.length===1&&hand.fist){
      this.armed=false
      this.since=-1
      if(this.fistReady){
        this.fistReady=false
        this.fistStart=time
        this.fistPalm=mid(hand.palm,hand.wrist)
      }
      if(this.fistStart>=0&&this.fistPalm){
        if(distance(this.fistPalm,mid(hand.palm,hand.wrist))>width*.11)this.fistStart=-1
        else return {x:1-this.fistPalm.x/width,y:this.fistPalm.y/height,time,
          action:'move' as const,releasePending:false,fist:this.fistStart===time?'begin':'hold'}
      }
      return {x:0,y:0,time,action:'move',releasePending:false,blocked:true}
    }else this.fistStart=-1
    if(hand.spread&&hand.ratio>this.open&&!this.closed&&!this.calibrating)this.fistReady=true
    const raw={x:1-hand.tip.x/width,y:hand.tip.y/height}
    if(!this.cursor)this.cursor={...raw}
    const ratio=hand.ratio
    // Hold the release point steady while the fingertips separate.
    if(!this.closed||ratio<this.open){
      // One Euro filter on the fingertip midpoint. Keep pinch distances raw
      // so smoothing never delays gesture thresholds or the release timestamp.
      const seconds=dt/1000
      const blend=1-Math.exp(-2*Math.PI*1.3*seconds)
      this.velocity.x+=((raw.x-this.cursor.x)/seconds-this.velocity.x)*blend
      this.velocity.y+=((raw.y-this.cursor.y)/seconds-this.velocity.y)*blend
      const cutoff=.48+18*Math.hypot(this.velocity.x,this.velocity.y)
      const alpha=1-Math.exp(-2*Math.PI*cutoff*seconds)
      this.cursor.x+=(raw.x-this.cursor.x)*alpha
      this.cursor.y+=(raw.y-this.cursor.y)*alpha
    }
    if(!this.closed&&hand.curled)this.armed=false
    if(!this.closed&&ratio>this.open&&!hand.curled)this.armed=true
    if(this.calibrating&&this.armed&&!hand.curled){
      this.minimum=Math.min(this.minimum,ratio)
      if(this.minimum<.34&&ratio>.55){
        this.close=Math.min(.38,Math.max(.21,this.minimum+.14))
        this.open=this.close+.17
        this.calibrating=false
      }
    }
    const switchPose=this.armed&&!this.calibrating&&(this.closed?ratio>this.open&&!hand.fist:ratio<this.close&&!hand.curled)
    if(!switchPose)this.since=-1
    else if(this.since<0)this.since=time
    let action:'start'|'end'|'move'='move'
    const at=this.since
    if(at>=0&&time-at>=(this.closed?60:80)){
      this.closed=!this.closed
      this.since=-1
      action=this.closed?'start':'end'
    }
    return {...this.cursor,action,releasePending:this.closed&&at>=0&&action==='move',
      time:action==='end'?at:time}
  }
}
