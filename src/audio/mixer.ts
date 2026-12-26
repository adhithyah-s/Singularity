import { seeded } from '../core/seed'
import type { Impact } from '../simulation/collisions'
import { ambience } from './ambience'

const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x))
type Collision={kind:Impact['kind']|'supernova',energy:number,absorbedStar?:boolean}
const pitch=(mass:number)=>146.83+25*Math.log2(1+mass*32)

// A gentle onset, a broad shoulder and a long release. All layers fall
// completely silent before their slot is reused.
function swell(gain:AudioParam,time:number,peak:number,rise:number,duration:number){
  gain.setValueAtTime(0,time)
  gain.linearRampToValueAtTime(peak*.12,time+rise*.28)
  gain.linearRampToValueAtTime(peak,time+rise)
  gain.exponentialRampToValueAtTime(peak*.52,time+duration*.26)
  gain.exponentialRampToValueAtTime(peak*.11,time+duration*.6)
  gain.exponentialRampToValueAtTime(.00001,time+duration*.98)
  gain.linearRampToValueAtTime(0,time+duration)
}

// Each slot has its own fade so reset can release an active sound without
// cutting the waveform or rescheduling the ambient chords.
function slot(ctx:BaseAudioContext,bus:AudioNode){
  const gain=ctx.createGain()
  gain.connect(bus)
  let sources:AudioScheduledSourceNode[]=[]
  let until=0
  return {
    get busy(){return until>ctx.currentTime},
    start(time:number,duration:number){
      until=time+duration
      sources=[]
      gain.gain.setValueAtTime(1,time)
      return (source:OscillatorNode|AudioBufferSourceNode,output:AudioNode,x:number,level:number,rise:number,length:number,sweep=0,offset=0)=>{
        const env=ctx.createGain(),pan=ctx.createStereoPanner()
        env.gain.value=0
        swell(env.gain,time,level,rise,length)
        pan.pan.setValueAtTime(clamp(x-sweep,-1,1),time)
        if(sweep)pan.pan.linearRampToValueAtTime(clamp(x+sweep,-1,1),time+length)
        output.connect(env).connect(pan).connect(gain)
        if(source instanceof AudioBufferSourceNode)source.start(time,offset)
        else source.start(time)
        source.stop(time+length)
        source.onended=()=>pan.disconnect()
        sources.push(source)
      }
    },
    clear(){
      const now=ctx.currentTime
      if(now>=until||!sources.length)return
      // Pin the start of the fade to this sample. Otherwise the ramp can
      // start at the previous automation event, back at the initial hit.
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(1,now)
      gain.gain.linearRampToValueAtTime(0,now+.04)
      until=now+.045
      for(const source of sources)source.stop(until)
      sources=[]
    }
  }
}

export function mixer(ctx:BaseAudioContext){
  const bus=ctx.createGain(),master=ctx.createGain()
  const limit=ctx.createWaveShaper()
  limit.curve=Float32Array.from({length:2049},(_,i)=>.76*Math.tanh((i-1024)/780))
  master.gain.value=0
  bus.connect(limit).connect(master).connect(ctx.destination)
  const {widen,scene}=ambience(ctx,bus)
  const warm=ctx.createPeriodicWave([0,0,0,0,0],[0,1,.52,.28,.12])
  const core=ctx.createOscillator(),formation=ctx.createGain()
  formation.gain.value=0
  core.connect(formation).connect(bus)
  core.start()

  const random=seeded(1837)
  // A fixed source rate keeps the rumble consistent between playback devices.
  // A six-second supernova tail can use 6.84 seconds of noise at 1.14x.
  const noise=ctx.createBuffer(1,24000*7,24000)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  const impacts=Array.from({length:4},()=>slot(ctx,bus))
  const passing=Array.from({length:2},()=>slot(ctx,bus))
  const chime=slot(ctx,bus)
  type Play=ReturnType<typeof chime.start>
  function resonance(play:Play,time:number,hz:number,from:number,x:number,level:number,rise:number,length:number){
    const tone=ctx.createOscillator()
    tone.setPeriodicWave(warm)
    tone.frequency.setValueAtTime(from,time)
    tone.frequency.exponentialRampToValueAtTime(hz,time+length*.32)
    play(tone,tone,x,level,rise,length)
  }
  function wash(play:Play,time:number,cutoff:number,x:number,level:number,rise:number,length:number,sweep=0){
    const source=ctx.createBufferSource()
    source.buffer=noise
    source.playbackRate.value=.86+.28*random()
    const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter()
    high.type='highpass'
    high.frequency.value=52
    low.type='lowpass'
    low.frequency.setValueAtTime(cutoff,time)
    low.frequency.exponentialRampToValueAtTime(cutoff*.38,time+length*.8)
    source.connect(high).connect(low)
    // Start each side at a different place in the buffer, without a loop seam.
    const offset=random()*Math.max(0,noise.duration-length*source.playbackRate.value)
    play(source,low,x,level*.71,rise,length,sweep,offset)
  }
  let lastHit=-Infinity,previousMass=0,previousScale=1
  return {
    scene,
    volume(v:number){master.gain.setTargetAtTime(v,ctx.currentTime,v===0 ? .015 : .12)},
    // Tap the same limited, volume-controlled mix as the speakers. Disconnect
    // just this branch when a clip ends so normal playback stays connected.
    capture(){
      if(!('createMediaStreamDestination' in ctx))return
      const destination=(ctx as AudioContext).createMediaStreamDestination()
      master.connect(destination)
      const [track]=destination.stream.getAudioTracks()
      return {track,dispose(){master.disconnect(destination);track.stop()}}
    },
    form(mass:number,factor:number){
      if(mass!==previousMass){
        if(mass)core.frequency.setTargetAtTime(pitch(mass),ctx.currentTime,previousMass ? .09 : .012)
        if(Boolean(mass)!==Boolean(previousMass))formation.gain.setTargetAtTime(mass ? .022 : 0,ctx.currentTime,.085)
        previousMass=mass
      }
      if(factor!==previousScale){widen(factor);previousScale=factor}
    },
    create(mass:number){
      if(chime.busy)return
      const time=ctx.currentTime+.006
      const play=chime.start(time,1.65),f=pitch(mass)
      resonance(play,time,f,f,0,.032,.115,1.15)
      resonance(play,time,1.5*f,1.5*f,.2,.012,.22,1.65)
    },
    hit(e:Collision,x:number){
      const now=ctx.currentTime
      const free=impacts.find(v=>!v.busy)
      if(!free||now-lastHit<.095)return
      lastHit=now
      const capture=e.kind==='capture',stellar=e.kind==='merge'&&e.absorbedStar
      const nova=e.kind==='supernova'
      const time=now+.006,tail=nova?6:capture?4.8:stellar?4.4:3.6
      const size=clamp(Math.log1p(e.energy)/7)
      const active=impacts.filter(v=>v.busy).length
      const weight=(.94+.24*size)/Math.sqrt(1+active*.55)
      const pan=clamp(x,-1,1)*.55
      const play=free.start(time,tail)
      // Low pressure wave with audible overtones on smaller speakers.
      const root=nova?36.71:capture?41.2:stellar?55:73.42
      if(stellar)resonance(play,time,110,158,pan*.2,.088*weight,.12,tail*.52)
      if(nova)resonance(play,time,220,330,pan*.3,.024,.95,tail)
      resonance(play,time,root,root*(1.24+.09*size),pan*.3,.19*weight,.094,tail*.66)
      // A later, wider bloom fills the middle as the initial rumble fades.
      resonance(play,time,root*1.5,root*1.56,pan-.18,.084*weight,.22,tail*.85)
      resonance(play,time,root*3,root*3.04,pan+.18,.032*weight,.43,tail)
      const cutoff=capture?260:stellar?410:530
      wash(play,time,cutoff,pan-.36,.52*weight,.12,tail*.78)
      wash(play,time,cutoff*.74,pan+.36,.53*weight,.29,tail)
    },
    pass(x:number,direction:number){
      const free=passing.find(v=>!v.busy)
      if(!free)return
      const time=ctx.currentTime+.006
      const play=free.start(time,1.65)
      wash(play,time,850,clamp(x,-.3,.3),.113,.38,1.65,direction*.65)
    },
    reset(){
      for(const v of [...impacts,...passing,chime])v.clear()
      lastHit=-Infinity
      previousMass=0
      formation.gain.setTargetAtTime(0,ctx.currentTime,.016)
      previousScale=1
      widen(1)
    }
  }
}
