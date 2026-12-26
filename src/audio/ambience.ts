import type { SceneId } from '../simulation/scenes'

// Relative bass and upper-register gains. Keep the sustained middle voices
// continuous while the sound changes colour as the camera arrives.
const balance:Record<SceneId,[number,number]>={
  'first-light':[1,1], 'twin-moons':[.82,1.22], 'comet-passage':[.75,1.5],
  'meteor-shower':[.93,1.36], 'polar-night':[.72,1.28], 'storm-eye':[1.16,.68],
  'lava-world':[1.14,.43], 'lava-fountains':[1.12,.84], protostar:[1.04,1.12],
  'stellar-jets':[.89,1.43], 'neutron-binary':[.78,1.56], kilonova:[1.08,1.34],
  'binary-dawn':[1.07,1.03], 'planetary-nebula':[.69,1.35], 'white-dwarf':[.64,1.6],
  'event-horizon':[1.2,.22], galaxy:[.9,1.21], sandbox:[.83,.85]
}

// Eight slow changes of voicing. Shared notes sustain through the changes.
// Frequencies are in Hz, followed by the gain at each eight-second interval.
const parts=[
  [110.00, 26, 16,  0,  0, 23, 17,  0,  9],
  [146.83,  0,  0, 23, 19,  0,  0, 23, 12],
  [164.81, 15,  0,  0,  0, 13, 16,  0,  0],
  [185.00,  0, 16, 12,  0,  0,  0, 14, 11],
  [220.00,  9, 12, 15, 10,  0,  8, 12,  8],
  [246.94,  0,  0,  0,  8, 11,  0,  0,  0],
  [277.18, 10,  8,  0,  0,  0, 10,  0,  0],
  [329.63,  5,  9,  6,  0,  9,  6,  0,  8],
  [369.99,  0,  0,  4,  7,  0,  0,  6,  0],
  [440.00,  0,  5,  0,  0,  0,  4,  0,  3],
  [493.88,  3,  0,  0,  0,  4,  0,  0,  0]
]

// Run the crossfades at control rate on the audio clock. No timers, note
// attacks or discontinuities at the loop point, even when rendering pauses.
function expression(ctx:BaseAudioContext,levels:number[]){
  const rate=100
  const steps=8*rate
  const curve=ctx.createBuffer(1,levels.length*steps,8000)
  const samples=curve.getChannelData(0)
  for(let i=0;i<samples.length;i++){
    const segment=Math.floor(i/steps)
    const blend=.5-.5*Math.cos(Math.PI*(i%steps)/steps)
    samples[i]=.001*((1-blend)*levels[segment]+blend*levels[(segment+1)%levels.length])
  }
  const source=ctx.createBufferSource()
  source.buffer=curve
  source.playbackRate.value=rate/curve.sampleRate
  source.loop=true
  source.start()
  return source
}

export function ambience(ctx:BaseAudioContext,bus:AudioNode){
  // A mostly pure fundamental with a little warmth above it. The two sides
  // drift by a few cents so the sustained notes have gentle internal motion.
  const wave=ctx.createPeriodicWave([0,0,0,0],[0,1,.19,.065])
  const sides=[-1,1].map(sign=>{
    const pan=ctx.createStereoPanner()
    pan.pan.value=sign*.55
    pan.connect(bus)
    const bands=[ctx.createGain(),ctx.createGain(),ctx.createGain()]
    for(const band of bands)band.connect(pan)
    return {pan,sign,bands}
  })
  for(const [i,[hz,...levels]] of parts.entries()){
    const envelope=expression(ctx,levels)
    for(const {bands,sign} of sides){
      const oscillator=ctx.createOscillator(),amp=ctx.createGain()
      oscillator.setPeriodicWave(wave)
      oscillator.frequency.value=hz
      oscillator.detune.value=sign*(i===0 ? .45 : 1.1+i%4*.48)
      amp.gain.value=0
      envelope.connect(amp.gain)
      oscillator.connect(amp).connect(bands[hz<200?0:hz<320?1:2])
      oscillator.start()
    }
  }
  let current:SceneId='first-light'
  function scene(id:SceneId){
    if(id===current)return
    current=id
    const [bass,air]=balance[id]
    for(const {bands} of sides){
      bands[0].gain.setTargetAtTime(bass,ctx.currentTime,.45)
      bands[2].gain.setTargetAtTime(air,ctx.currentTime,.45)
    }
  }
  function widen(scale:number){
    const width=Math.min(.94,.55*Math.sqrt(scale))
    for(const {pan,sign} of sides)pan.pan.setTargetAtTime(width*sign,ctx.currentTime,.35)
  }
  return {widen,scene}
}
