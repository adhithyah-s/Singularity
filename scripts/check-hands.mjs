// Local-only, visible test. Chrome asks for access after an explicit click.
// No browser permission overrides, screenshots, microphone or saved traces.
import {chromium} from 'playwright'
import {preview} from 'vite'

const app=await preview({preview:{host:'localhost',port:4194,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:false})
  const page=await browser.newPage({viewport:null,reducedMotion:'no-preference'})
  const origin='http://localhost:4194'
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/?view=system&seed=42&check=hands')
  await page.waitForSelector('#beginCheck',{timeout:55000})
  await page.bringToFront()
  console.log('Press Start camera check when ready. Esc stops the session.')
  for(let pass=0;pass<2;){
    const light=pass===0?'Front light':'Room light'
    await page.locator('#handCheck small').evaluate((el,text)=>el.textContent=text,'HAND CHECK · '+light.toUpperCase())
    if(light==='Room light'){
      await page.locator('#beginCheck').evaluate(el=>el.textContent='Start room light check')
    }
    await page.waitForFunction(()=>{
      const panel=document.querySelector('#handCheck')
      return !panel||panel.dataset.state==='running'
    },undefined,{timeout:360000})
    if(!await page.locator('#handCheck').count())break
    await page.waitForFunction(()=>document.querySelector('#handCheck')?.dataset.state!=='running',undefined,{timeout:255000})
    const summary=await page.evaluate(()=>document.querySelector('#handCheck')?.dataset.report)
    if(!summary)break
    const report=JSON.parse(summary)
    const reason=await page.locator('#handCheck h2').textContent()
    console.log(light,reason,report)
    const usable=report.completed&&report.off&&report.casualSeen>0
    if(usable)pass++
    if(!report.off||pass===2){
      await page.waitForSelector('#handCheck',{state:'detached',timeout:60000}).catch(()=>{})
      break
    }
  }
}catch(error){
  if(error.name==='TimeoutError'||!browser?.isConnected()||error.message.includes('has been closed'))
    console.log('Check ended without further results.')
  else throw error
}finally{
  await browser?.close()
  await app.close()
}
