// Accelerated simulation-time endurance check. This is separate from the
// native-resolution frame benchmark. Every draw advances eight physics ticks.
import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

await mkdir('.browser-check',{recursive:true})
const server=await preview({preview:{host:'localhost',port:4196,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome'})
  const output=[]
  const lava=process.argv.includes('--lava')
  for(const scene of lava?['lava-world','lava-fountains']:['planetary-nebula','white-dwarf']){
    const p=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:.4,permissions:[],reducedMotion:'no-preference'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
    await p.addInitScript(()=>{
      const pending=new Map()
      let serial=0,frame=0
      window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial}
      window.cancelAnimationFrame=id=>pending.delete(id)
      window.advance=n=>{
        for(let i=0;i<n;i++){
          const tasks=[...pending.values()]
          pending.clear()
          const t=++frame*1000/30
          if(!tasks.length)throw Error('Render loop stopped')
          for(const task of tasks)task(t)
        }
      }
      navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected capture')}
    })
    await p.goto('http://localhost:4196/?scene='+scene+'&seed=42')
    await p.evaluate(()=>{
      document.querySelector('#adaptive').checked=false
      document.querySelector('#faster').click()
      window.advance(1)
      if(document.querySelector('#speed').textContent!=='2×')throw Error('Wrong clock rate')
    })
    const samples=[]
    for(let minute=1;minute<=60;minute++){
      const result=await p.evaluate(()=>{
        // Yield between blocks so the GPU can drain its command queue.
        const c=document.querySelector('canvas')
        window.advance(900)
        const gl=c.getContext('webgl2')
        const pixels=new Uint8Array(c.width*c.height*4)
        gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let fingerprint=0,lit=0
        for(let i=0;i<pixels.length;i+=4){
          fingerprint=(Math.imul(fingerprint,31)+pixels[i]+pixels[i+1]*256+pixels[i+2]*65536)>>>0
          if(pixels[i+2]>150)lit++
        }
        return {time:parseFloat(document.querySelector('time').dateTime.slice(2)),resources:c.dataset.resources,
          size:[c.width,c.height],calls:c.dataset.calls,ready:c.dataset.ready,lit,fingerprint,error:gl.getError()}
      })
      assert.equal(result.ready,'true')
      assert.equal(result.error,0)
      assert.ok(result.lit>30,'Unexpected dark frame')
      assert.ok(Math.abs(result.time-minute*60)<.2,'Unexpected clock drift at '+result.time)
      if(samples.length){
        assert.equal(result.resources,samples[0].resources)
        assert.equal(result.calls,samples[0].calls)
        assert.notEqual(result.fingerprint,samples.at(-1).fingerprint,'Frozen image')
      }
      samples.push(result)
      if(minute===1||minute%15===0)console.log(scene,minute,'minutes',JSON.stringify(result))
    }
    await p.evaluate(()=>{document.querySelector('#restart').click();window.advance(1)})
    assert.equal(await p.locator('time').textContent(),'00:00.0')
    assert.deepEqual(errors,[])
    output.push({scene,samples})
    await writeFile(lava?'.browser-check/lava-endurance.json':'.browser-check/remnant-endurance.json',JSON.stringify(output,null,2))
    await p.close()
  }
}finally{
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}