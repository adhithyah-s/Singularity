import { expect,test } from './fixtures'
import { build } from 'vite'

test('collisions swell gently, sustain their weight and release cleanly under load',async({page})=>{
  // Render the real synth on the browser audio clock without speakers or a
  // test-only API in the application. Isolate the effect by subtracting the bed.
  const result=await build({configFile:false,logLevel:'silent',build:{
    write:false,lib:{entry:'src/audio/mixer.ts',formats:['es']}
  }})
  const bundle=Array.isArray(result)?result[0]:result
  if(!('output' in bundle)||bundle.output[0].type!=='chunk')throw Error('Missing audio bundle')
  const body=bundle.output[0].code
  await page.route('**/audio-check',route=>route.fulfill({contentType:'text/html',body:'<title>Audio check</title>'}))
  await page.route('**/audio.mjs',route=>route.fulfill({contentType:'text/javascript',body}))
  await page.goto('/audio-check')
  const levels=await page.evaluate(async path=>{
    const {mixer}=await import(path) as typeof import('../../src/audio/mixer')
    const rate=48000
    async function render(kind?:'shatter'|'merge'|'capture'|'burst'){
      const ctx=new OfflineAudioContext(2,rate*6,rate)
      const mix=mixer(ctx)
      mix.volume(1)
      const burst=kind==='burst'
      const points=burst?[.5,.62,.74,.86,.98,1.1,1.23]:[.5]
      const stops=points.map(t=>ctx.suspend(t))
      const rendering=ctx.startRendering()
      for(const [i,stop] of stops.entries()){
        await stop
        if(burst&&i===stops.length-1)mix.reset()
        else if(kind)for(let n=0;n<(burst?8:1);n++){
          mix.hit({kind:burst?'shatter':kind,energy:burst?1e5:3,absorbedStar:true},.15)
        }
        await ctx.resume()
      }
      const output=await rendering
      return [output.getChannelData(0),output.getChannelData(1)]
    }
    const rms=(channels:Float32Array[],start:number,end:number)=>{
      let energy=0
      for(const samples of channels)for(let i=Math.round(rate*start);i<Math.round(rate*end);i++)energy+=samples[i]**2
      return Math.sqrt(energy/(2*rate*(end-start)))
    }
    const bed=await render()
    const effects=[]
    for(const kind of ['shatter','merge','capture','burst'] as const){
      const buffers=await render(kind)
      let peak=0,jump=0
      buffers.forEach((samples,c)=>{
        for(let i=0;i<samples.length;i++){
          peak=Math.max(peak,Math.abs(samples[i]))
          samples[i]-=bed[c][i]
          if(i)jump=Math.max(jump,Math.abs(samples[i]-samples[i-1]))
        }
      })
      effects.push({kind,peak,jump,onset:rms(buffers,.5,.535),body:rms(buffers,.6,.85),
        tail:rms(buffers,1.5,1.7),end:rms(buffers,kind==='burst'?1.35:5.5,6)})
    }
    return {background:rms(bed,.5,6),effects}
  },'/audio.mjs')
  expect(levels.background).toBeGreaterThan(.006)
  expect(levels.background).toBeLessThan(.036)
  for(const cue of levels.effects){
    expect(cue.peak,cue.kind).toBeLessThan(.76)
    expect(cue.jump,cue.kind).toBeLessThan(.045)
    expect(cue.onset,cue.kind).toBeLessThan(cue.body*.22)
    expect(cue.body,cue.kind).toBeGreaterThan(levels.background*2)
    if(cue.kind!=='burst')expect(cue.tail,cue.kind).toBeGreaterThan(cue.body*.15)
    expect(cue.end,cue.kind).toBeLessThan(.00001)
  }
})
