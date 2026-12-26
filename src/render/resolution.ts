import type { Quality } from '../simulation/dust'

export const presets={
  eco:{scale:.8,limit:24,detail:0,trail:10},
  balanced:{scale:1,limit:48,detail:1,trail:10},
  high:{scale:1,limit:96,detail:2,trail:15},
  cinematic:{scale:1,limit:128,detail:3,trail:15}
}

// Independent budgets for the close-up and the system. Never raise the
// selected preset. Each decision uses complete, non-overlapping 2 s windows.
export class RenderBudget {
  private last=0
  private frames=0
  private late=0
  private elapsed=0
  private slow=0
  private fast=0
  private blockedUntil=0
  private level=0
  private adaptive=true
  private tracking=false
  quality:Quality='balanced'
  get stage(){return this.level}
  get scale(){return Math.max(.65,presets[this.quality].scale-[0,.12,.2][Math.min(this.level,2)])}
  get detail(){return this.level>=3?0:presets[this.quality].detail}
  get dustFactor(){return this.level>=5 ? .0625:this.level>=4 ? .25:1}
  get pixels(){return 1920*1080*this.scale**2}
  sample(time:number,running:boolean,quality:Quality=this.quality,adaptive=this.adaptive,tracking=false){
    if(quality!==this.quality||this.adaptive!==adaptive||this.tracking!==tracking){
      this.quality=quality
      this.adaptive=adaptive
      this.tracking=tracking
      this.blockedUntil=this.last=0
      // Reserve room for video transfers and the detector. Leave its camera
      // resolution intact and climb back to native size with sustained headroom.
      this.level=adaptive&&tracking&&quality!=='eco'?2:0
    }
    const delta=time-this.last
    const skip=!this.last||!running||!adaptive||delta<=0||delta>250||time<this.blockedUntil
    this.last=running?time:0
    if(skip){this.frames=this.late=this.elapsed=this.fast=this.slow=0;return}
    this.frames++
    if(delta>22)this.late++
    this.elapsed+=delta
    if(this.elapsed<2000)return
    const mean=this.elapsed/this.frames
    // Camera transfers can produce a long tail despite a fast average.
    const misses=this.late/this.frames
    this.slow=mean>20||misses>.05?this.slow+1:0
    this.fast=mean<14&&misses<.03?this.fast+this.elapsed:0
    this.frames=this.late=this.elapsed=0
    if(this.slow>=2&&this.level<5)this.level++
    else if(this.fast>=10000&&this.level>0)this.level--
    else return
    this.fast=this.slow=0
    this.blockedUntil=time+4000
  }
}
