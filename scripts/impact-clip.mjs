// Capture a slow-motion close-up with the app's actual recorder and audio.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {stat,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

await mkdir('release',{recursive:true})
const nova=process.argv.includes('--nova')
const path=nova?'release/Singularity-Supernova.webm':'release/Singularity-Impact.webm'
const verifyOnly=process.argv.includes('--verify')
const server=verifyOnly?null:await preview({preview:{host:'localhost',port:4189,strictPort:true}})
const browser=await chromium.launch({channel:'chrome'})
async function record(){
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference',permissions:[]})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text())})
  page.setDefaultTimeout(65000)
  await page.goto('http://localhost:4189/?view=system&seed=42',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('canvas[data-ready=true]')
  console.log('Scene ready')
  await page.locator('#sound').click()
  await page.waitForTimeout(900)
  await page.keyboard.press('r')
  // Frame the nova's hot inner shell, then pull back as the ejecta expand.
  const zoomSteps=nova?8:0
  for(let i=0;i<zoomSteps;i++)await page.keyboard.press('=')
  await page.waitForTimeout(200)
  await page.keyboard.press('[')
  await page.keyboard.press('v')
  await page.waitForSelector('#recording:not([hidden])')
  assert.match(await page.locator('#recording').getAttribute('title'),/with sound/)
  console.log(nova?'Recording supernova with sound':'Recording impact with sound')
  const metrics=await page.evaluate(async zoomSteps=>{
    const time=()=>Number(document.querySelector('time').dateTime.slice(2,-1))
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const tap=id=>document.querySelector('#'+id).click()
    const start=time()
    if(!zoomSteps)tap('stage')
    let pullback=0
    let hit=0,prev=0,ms=0,slow=false,normal=false,first=false
    let times=[]
    for(let i=0;i<3000;i++){
      const t=await frame(),s=time()-start
      if(prev){times.push(t-prev);ms+=t-prev}
      prev=t
      if(zoomSteps){
        if(!hit&&s>=.7){tap('nova');hit=s}
        if(pullback<zoomSteps&&s>=2.05+.16*pullback){
          window.dispatchEvent(new KeyboardEvent('keydown',{key:'-'}))
          pullback++
        }
        if(!first&&s>=3.25){first=true;tap('faster')}
        if(s>=13.6||ms>25000)break
        continue
      }
      if(!slow&&s>=1.4){slow=true;tap('slower')}
      if(!hit&&document.querySelector('#impactNote').textContent.includes('shattered'))hit=s
      if(!first&&s>=2.8){first=true;tap('faster')}
      if(!normal&&s>=4.6){normal=true;tap('faster')}
      if(s>7||ms>23000)break
    }
    times.sort((a,b)=>a-b)
    const q=x=>+times[Math.floor(x*times.length)].toFixed(2)
    return {hit,elapsed:time()-start,frames:times.length,median:q(.5),p95:q(.95),max:times.at(-1)}
  },zoomSteps)
  console.log('During recording',metrics)
  const save=page.waitForEvent('download',{timeout:25000})
  await page.keyboard.press('v')
  const file=await save
  await file.saveAs(path)
  assert.ok(metrics.hit&&metrics.elapsed>=5)
  assert.deepEqual(errors,[])
  await page.close()
}
try{
  if(!verifyOnly)await record()
  // Verify the downloaded file in its own document, outside the app's CSP.
  const viewer=await browser.newPage()
  await viewer.setContent('<input type=file><video muted></video>')
  await viewer.locator('input').setInputFiles(path)
  const result=await viewer.evaluate(async()=>{
    const v=document.querySelector('video')
    const file=document.querySelector('input').files[0]
    v.src=URL.createObjectURL(file)
    const audio=new AudioContext()
    const mix=await audio.decodeAudioData(await file.arrayBuffer())
    const audible=mix.getChannelData(0).some(sample=>Math.abs(sample)>.0001)
    await audio.close()
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    let frames=0,peak=0
    function scan(){
      ctx.drawImage(v,0,0,300,150)
      const rgb=ctx.getImageData(0,0,300,150).data
      let orange=0
      for(let i=0;i<rgb.length;i+=4)if(rgb[i]>150&&rgb[i]>rgb[i+2]*2)orange++
      peak=Math.max(peak,orange)
      frames++
      if(!v.ended)v.requestVideoFrameCallback(scan)
    }
    v.requestVideoFrameCallback(scan)
    const finished=new Promise((resolve,reject)=>{
      v.onended=resolve
      v.onerror=()=>reject(Error('Video decode failed'))
      setTimeout(()=>reject(Error('Video playback stalled')),45000)
    })
    v.playbackRate=2
    await v.play()
    await finished
    return {width:v.videoWidth,height:v.videoHeight,frames,peak,audible,duration:mix.duration}
  })
  console.log('Decoded',result,(await stat(path)).size,'bytes')
  assert.ok(result.frames>20&&result.audible&&result.peak>1000&&result.duration>5)
}finally{
  await browser.close()
  server?.httpServer.closeAllConnections()
  await server?.close()
}
