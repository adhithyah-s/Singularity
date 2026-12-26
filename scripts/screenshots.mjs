// Drive the production simulation at 30 display Hz (four physics ticks/frame).
// No scene or pixel overrides. Repeat at both laptop resolutions.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const dir='docs/screenshots'
await mkdir(dir,{recursive:true})
const server=await preview({preview:{host:'localhost',port:4188,strictPort:true}})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
  const page=await browser.newPage()
  const capture=await page.context().newCDPSession(page)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
  await page.addInitScript(()=>{
    let id=0,time=0
    const pending=new Map()
    window.requestAnimationFrame=cb=>{pending.set(++id,cb);return id}
    window.cancelAnimationFrame=i=>pending.delete(i)
    window.advance=n=>{
      for(let i=0;i<n;i++){
        time+=1000/30
        const frame=[...pending.values()]
        pending.clear()
        for(const cb of frame)cb(time)
      }
    }
  })
  const advance=async n=>{
    while(n>0){
      const size=Math.min(n,10)
      await page.evaluate(size=>window.advance(size),size)
      n-=size
    }
  }
  async function open(query,reducedMotion='reduce'){
    await page.emulateMedia({reducedMotion})
    await page.goto('http://localhost:4188/?seed=42'+query)
    await page.evaluate(()=>{document.querySelector('#adaptive').checked=false})
    await advance(1)
  }
  const click=sel=>page.evaluate(sel=>document.querySelector(sel).click(),sel)
  const key=(key,count=1)=>page.evaluate(([key,count])=>{
    for(let i=0;i<count;i++)window.dispatchEvent(new KeyboardEvent('keydown',{key}))
  },[key,count])
  for(const [width,height] of [[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height})
    async function shot(id){
      if(await page.locator('canvas').getAttribute('data-ready')!=='true')throw Error('Scene failed to draw')
      const {data}=await capture.send('Page.captureScreenshot',{format:'webp',quality:90})
      await writeFile(dir+'/'+id+'-'+width+'.webp',Buffer.from(data,'base64'))
      console.log(id,width,await page.locator('time').textContent())
    }
    async function collision(){
      await open('&view=system','no-preference')
      await click('#stage')
      await advance(68)
      await shot('collision')
    }
    if(process.argv.includes('--impact-only')){
      await collision()
      continue
    }
    if(process.argv.includes('--lava-only')){
      for(const id of ['lava-world','lava-fountains']){
        await open('&scene='+id,'no-preference')
        await key('h')
        await advance(15)
        await shot(id)
      }
      continue
    }
    if(process.argv.includes('--remnant-only')){
      for(const id of ['planetary-nebula','white-dwarf']){
        await open('&scene='+id,'no-preference')
        await key('h')
        await advance(20)
        await shot(id)
      }
      continue
    }
    if(process.argv.includes('--compact-only')){
      for(const id of ['neutron-binary','kilonova']){
        await open('&scene='+id,'no-preference')
        await key('h')
        await advance(id==='neutron-binary'?9:156)
        await shot(id)
      }
      continue
    }
    if(process.argv.includes('--birth-only')){
      for(const id of ['protostar','stellar-jets']){
        await open('&scene='+id,'no-preference')
        await key('h')
        await advance(id==='protostar'?16:43)
        await shot(id)
      }
      continue
    }
    if(process.argv.includes('--weather-only')){
      for(const id of ['polar-night','storm-eye']){
        await open('&scene='+id,'no-preference')
        await key('h')
        await advance(id==='polar-night'?24:5)
        await shot(id)
      }
      continue
    }
    if(width===1366&&!process.argv.some(arg=>['--planets-only','--moons-only','--rings-only'].includes(arg))){
      for(const id of ['comet-passage','meteor-shower']){
        await open('&scene='+id)
        await key('h')
        await click('#orbits')
        await advance(id==='comet-passage'?35:16)
        await shot(id)
      }
    }
    if(process.argv.includes('--sky-only'))continue
    if(width===1366&&!process.argv.includes('--planets-only')){
      await open('&scene=twin-moons')
      await key('h')
      await advance(1)
      await shot('twin-moons')
      await click('#orbits')
      await advance(140)
      await shot('moon-orbits')
      await open('&view=system')
      await click('#planets button:nth-child(2)')
      await key('ArrowRight',51)
      await key('ArrowDown',26)
      await key('=',9)
      await key('h')
      await advance(2)
      await shot('ring-shadow')
    }
    if(process.argv.includes('--moons-only'))continue
    if(width===1366){
      for(const [name,slot,yaw,zoom] of [['cinder',1,-9,13],['pelagos',2,34,13],['vesper',3,-18,10]]){
        await open('&view=system')
        await click('#planets button:nth-child('+slot+')')
        await key(yaw>0?'ArrowRight':'ArrowLeft',Math.abs(yaw))
        await key('ArrowDown',5)
        await key('=',zoom)
        await key('h')
        await advance(3)
        await shot(name)
      }
    }
    if(process.argv.includes('--planets-only'))continue
    await open('')
    await shot('eclipse')
    await open('&view=system')
    await click('#planets button:nth-child(2)')
    await key('ArrowLeft',22)
    await key('ArrowDown',11)
    await advance(1)
    await shot('transit')
    if(process.argv.includes('--rings-only'))continue
    await open('&scene=event-horizon')
    await key('ArrowDown',8)
    await click('#orbits')
    await advance(21)
    await shot('lensing')
    await advance(50)
    await shot('capture')
    await collision()
  }
  if(errors.length)throw Error(errors.join(', '))
}finally{
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
