// Run against a built site on loopback. All capture inputs are synthetic.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'

const folder='.browser-check'
const trackingOnly=process.argv.includes('--tracking')
const autoOnly=process.argv.includes('--auto')
await mkdir(folder,{recursive:true})
const server=await preview({preview:{host:'localhost',port:4186,strictPort:true}})
const browser=await chromium.launch({channel:'chrome'})
const results=[],errors=[],messages=[]
const p=await browser.newPage({viewport:{width:1920,height:1080}})
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{
  if(m.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')messages.push(m.text())
  else if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())
})
try{
  await p.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async options=>{
      if(options.audio!==false)throw Error('Unexpected audio input')
      const c=document.createElement('canvas')
      c.width=640;c.height=480
      const stream=c.captureStream(30)
      const timer=setInterval(()=>{
        c.getContext('2d').fillRect(0,0,c.width,c.height)
        if(!stream.active)clearInterval(timer)
      },33)
      return stream
    }
    const sources=new Set()
    for(const node of [OscillatorNode,AudioBufferSourceNode]){
      const start=node.prototype.start
      node.prototype.start=function(...args){
        sources.add(this)
        this.addEventListener('ended',()=>sources.delete(this),{once:true})
        return start.apply(this,args)
      }
    }
    window.sourceCount=()=>sources.size
  })
  await p.goto('http://localhost:4186/?view=system&seed=42')
  await p.waitForSelector('canvas[data-ready=true]')
  await p.locator('#sound').click()
  const gpu=await p.locator('canvas').getAttribute('data-gpu')
  const begin=Date.now()
  console.log(gpu)
  const scenarios=[['balanced',false,false],['eco',false,false],['high',false,false],
                   ['cinematic',false,false],['balanced',true,false],['balanced',true,true]]
  for(const [preset,tracking,adaptive] of scenarios){
    if(autoOnly&&!adaptive)continue
    if(trackingOnly&&!tracking)continue
    await p.evaluate(([preset,adaptive])=>{
      const q=document.querySelector('#quality'),auto=document.querySelector('#adaptive')
      q.value=preset;auto.checked=adaptive
      for(const el of [q,auto])el.dispatchEvent(new Event('change'))
      document.querySelector('#restart').click()
    },[preset,adaptive])
    if(tracking&&await p.locator('#hands').getAttribute('aria-pressed')==='false'){
      await p.locator('#hands').click()
      await p.waitForFunction(()=>document.querySelector('canvas').dataset.inference||
        document.querySelector('#hands').getAttribute('aria-pressed')==='false',undefined,{timeout:55000})
      if(!await p.locator('canvas').getAttribute('data-inference')){
        throw Error('Detector initialization failed. '+await p.locator('#handStatus').textContent())
      }
    }
    await p.waitForTimeout(10000)
    for(let repeat=1;repeat<=(adaptive?1:3);repeat++){
      const data=await p.evaluate(async()=>{
        const c=document.querySelector('canvas'),d=c.dataset
        const click=id=>document.querySelector(id).click()
        const press=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key}))
        const samples=[],draws=[],inference=[],response=[],changes=[],events=[]
        let last=0,previousStage='',lost=0,seen=false
        const observer=new MutationObserver(list=>{
          for(const m of list){
            if(m.attributeName==='data-inference'&&d.inference!==undefined){
              inference.push(+d.inference)
              if(seen&&d.tracked==='0')lost++
              seen=d.tracked!=='0'
            }
            if(m.attributeName==='data-response'&&d.response!==undefined)response.push(+d.response)
          }
        })
        observer.observe(c,{attributes:true,attributeFilter:['data-inference','data-response']})
        const notes=new MutationObserver(()=>{const msg=document.querySelector('#impactNote').textContent;if(msg)events.push(msg)})
        notes.observe(document.querySelector('#impactNote'),{childList:true})
        press('Home')
        click('#restart')
        const actions=[
          [2500,()=>click('#planets button:nth-child(2)')],
          [9000,()=>press('Home')],
          [14500,()=>click('#stage')],
          [24500,()=>press('ArrowRight')],
          [28200,()=>press('Home')],
          [35000,()=>{
            c.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:590,clientY:435}))
            press('b')
          }],
          [37000,()=>window.dispatchEvent(new KeyboardEvent('keyup',{key:'b'}))],
          [41000,()=>document.querySelector('#planets .hole')?.click()],
          [54000,()=>press('Home')]
        ]
        let origin=0
        await new Promise(resolve=>requestAnimationFrame(function sample(t){
          if(!origin)origin=t
          if(last){samples.push(t-last);draws.push(+d.calls)}
          last=t
          if(d.stage!==previousStage){
            changes.push([Math.round(t-origin),+d.stage,c.width,c.height,+d.particles])
            previousStage=d.stage
          }
          while(actions.length&&t-origin>=actions[0][0])actions.shift()[1]()
          if(t-origin<60000)requestAnimationFrame(sample)
          else resolve()
        }))
        observer.disconnect()
        notes.disconnect()
        function stats(a){
          if(!a.length)return null
          a.sort((a,b)=>a-b)
          const q=f=>+a[Math.floor(f*(a.length-1))].toFixed(2)
          return {n:a.length,median:q(.5),p95:q(.95),max:q(1)}
        }
        return {ms:stats(samples),draws:stats(draws),changes,inference:stats(inference),response:stats(response),
          lost:seen||lost?lost:null,detectorActive:!!d.inference,events,resources:d.resources,sources:window.sourceCount(),dust:d.dust,
          seconds:document.querySelector('time').textContent}
      })
      results.push({preset,tracking,adaptive,repeat,...data})
      if(tracking&&(!data.inference||!data.response||!data.detectorActive))errors.push('Detector samples missing on pass '+repeat)
      if(!data.events.some(e=>e.includes('shattered'))||!data.events.some(e=>e.includes('captured Sun'))){
        errors.push('Incomplete encounter on '+preset+' pass '+repeat)
      }
      console.log(preset,tracking,adaptive,repeat,data.ms,data.events.length,data.resources,data.sources)
      const file=autoOnly?'/auto.json':trackingOnly?'/tracking.json':'/results.json'
      await writeFile(folder+file,JSON.stringify({gpu,elapsed:(Date.now()-begin)/1000,results,errors,messages},null,2))
    }
  }
  if(errors.length)throw Error(errors.join(', '))
}finally{await browser.close();await server.close()}
