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
    return {pan,sign}
  })
  for(const [i,[hz,...levels]] of parts.entries()){
    const envelope=expression(ctx,levels)
    for(const {pan,sign} of sides){
      const oscillator=ctx.createOscillator(),amp=ctx.createGain()
      oscillator.setPeriodicWave(wave)
      oscillator.frequency.value=hz
      oscillator.detune.value=sign*(i===0 ? .45 : 1.1+i%4*.48)
      amp.gain.value=0
      envelope.connect(amp.gain)
      oscillator.connect(amp).connect(pan)
      oscillator.start()
    }
  }
  return (scale:number)=>{
    const width=Math.min(.94,.55*Math.sqrt(scale))
    for(const {pan,sign} of sides)pan.pan.setTargetAtTime(width*sign,ctx.currentTime,.35)
  }
}
