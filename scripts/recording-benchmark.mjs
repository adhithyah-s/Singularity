import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile,stat} from 'node:fs/promises'
await mkdir('.browser-check',{recursive:true})
const server=await preview({preview:{host:'localhost',port:4187,strictPort:true}})
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const errors=[],samples=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
try{
  await page.goto('http://localhost:4187/?view=system&seed=42')
  await page.waitForSelector('canvas[data-ready=true]')
  await page.locator('#sound').click()
  const gpu=await page.locator('canvas').getAttribute('data-gpu')
  await page.evaluate(()=>{document.querySelector('#adaptive').checked=false})
  await page.waitForTimeout(5000)
  for(const recording of [false,true,true,false]){
    await page.locator('#restart').click()
    await page.waitForTimeout(800)
    if(recording){
      await page.keyboard.press('v')
      await page.locator('#recording').waitFor({state:'visible',timeout:10000})
      const label=await page.locator('#recording').getAttribute('title')
      if(!label?.includes('with sound')){
        throw Error('The app mix was not attached')
      }
    }
    const metrics=await page.evaluate(async()=>{
      const samples=[]
      let start,previous
      await new Promise(resolve=>requestAnimationFrame(function sample(t){
        if(!start)start=t
        if(previous)samples.push(t-previous)
        previous=t
        if(t-start<10000)requestAnimationFrame(sample)
        else resolve()
      }))
      samples.sort((a,b)=>a-b)
      const q=f=>+samples[Math.floor(f*(samples.length-1))].toFixed(2)
      return {n:samples.length,median:q(.5),p95:q(.95),max:q(1)}
    })
    if(recording){
      const before=Date.now()
      const previous=await page.locator('#downloadClip').getAttribute('href')
      const download=page.waitForEvent('download',{timeout:22000}).catch(()=>null)
      await page.keyboard.press('v')
      await page.waitForFunction(old=>{
        const url=document.querySelector('#downloadClip').getAttribute('href')
        return url&&url!==old
      },previous,{timeout:20000})
      metrics.finalizeMs=Date.now()-before
      let file=await download
      metrics.automatic=!!file
      if(!file){
        const retry=page.waitForEvent('download')
        await page.locator('#scenes').click()
        await page.locator('#showFiles').click()
        await page.locator('#downloadClip').click()
        file=await retry
        await page.keyboard.press('Escape')
      }
      metrics.bytes=(await stat(await file.path())).size
      if(metrics.bytes<1024)throw Error('Clip missing media data')
      await file.delete()
    }
    console.log(recording,metrics)
    samples.push({recording,...metrics})
  }
  if(errors.length)throw Error(errors.join(', '))
  await writeFile('.browser-check/recording.json',JSON.stringify({
    gpu,viewport:[1920,1080],scene:'first-light',seed:42,preset:'balanced',adaptive:false,
    sound:true,secondsPerRun:10,samples
  },null,2))
}finally{
  await browser.close()
  await server.close()
}
