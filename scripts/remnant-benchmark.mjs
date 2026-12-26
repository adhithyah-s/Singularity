// Measure real animation callbacks while using the normal orbit controls.
// Run against dist with other GPU workloads stopped.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'localhost',port:4195,strictPort:true}})
const channel=process.argv.includes('--edge')?'msedge':'chrome'
const lava=process.argv.includes('--lava')
const quick=process.argv.includes('--quick')
const zoom=process.argv.includes('--zoom')
const results=[],errors=[]
let browser
try{
  browser=await chromium.launch({channel})
  const page=await browser.newPage({permissions:[],reducedMotion:'no-preference'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected capture')}
  })
  const profiles=quick||zoom?[[1920,1080,'balanced']]:
    [[1366,768,'balanced'],[1920,1080,'balanced'],[1920,1080,'eco']]
  for(const [width,height,quality] of profiles){
    await page.setViewportSize({width,height})
    for(const scene of lava?['lava-world','lava-fountains']:['planetary-nebula','white-dwarf']){
      await page.goto('http://localhost:4195/?seed=42&scene='+scene)
      await page.waitForSelector('canvas[data-ready=true]')
      await page.evaluate(({quality,zoom})=>{
        const select=document.querySelector('#quality')
        select.value=quality
        document.querySelector('#adaptive').checked=zoom
        select.dispatchEvent(new Event('change'))
        if(zoom){
          for(let i=0;i<10;i++)window.dispatchEvent(new KeyboardEvent('keydown',{key:'='}))
        }
      },{quality,zoom})
      await page.waitForTimeout(zoom?9000:1250)
      const timing=await page.evaluate(async ms=>{
        const canvas=document.querySelector('canvas'),data=canvas.dataset
        const seconds=()=>parseFloat(document.querySelector('time').dateTime.slice(2))
        const start=seconds(),samples=[]
        let last,origin,next=0
        await new Promise(resolve=>requestAnimationFrame(function frame(now){
          origin??=now
          const elapsed=now-origin
          if(last!==undefined)samples.push(now-last)
          last=now
          if(elapsed>=next){
            const key=elapsed<ms*.5?'ArrowRight':'ArrowLeft'
            window.dispatchEvent(new KeyboardEvent('keydown',{key}))
            next+=80
          }
          if(elapsed<ms)requestAnimationFrame(frame)
          else resolve()
        }))
        samples.sort((a,b)=>a-b)
        const p=q=>+samples[Math.floor(q*(samples.length-1))].toFixed(2)
        return {buffer:[canvas.width,canvas.height],frames:samples.length,median:p(.5),p95:p(.95),
          p99:p(.99),over33:samples.filter(x=>x>33.34).length,stage:data.stage,
          simulated:+(seconds()-start).toFixed(1),calls:data.calls,resources:data.resources}
      },quick?4000:8000)
      console.log(scene,width,quality,JSON.stringify(timing))
      if(!zoom)assert.equal(timing.stage,'0')
      assert.ok(timing.simulated>0,'simulation did not advance')
      results.push({scene,width,height,quality,...timing})
    }
  }
  assert.deepEqual(errors,[])
  await mkdir('.browser-check',{recursive:true})
  const gpu=await page.locator('canvas').getAttribute('data-gpu')
  console.log(gpu)
  await writeFile('.browser-check/'+(lava?'lava-':'remnants-')+channel+(zoom?'-zoom':quick?'-quick':'')+'.json',
    JSON.stringify({channel,gpu,results},null,2))
}finally{
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
