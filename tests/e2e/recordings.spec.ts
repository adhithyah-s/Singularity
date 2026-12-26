import {test,expect,type Page} from './fixtures'
import {readFile} from 'node:fs/promises'
import type {Recording} from '../../src/core/replay'
import {sameScene} from './scenePixels'

async function save(page:Page):Promise<Recording>{
  await page.locator('#settings').click()
  const download=page.waitForEvent('download')
  await page.locator('#showFiles').click()
  await page.locator('#saveRun').click()
  const file=await download
  const data=JSON.parse(await readFile(await file.path(),'utf8'))
  await page.keyboard.press('Escape')
  return data
}

test('manual quality changes preserve the paused simulation across all four presets',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?scene=galaxy&seed=42')
  const canvas=page.locator('canvas')
  const before=await save(page)
  await page.locator('#settings').click()
  await page.locator('#adaptive').uncheck()
  for(const [name,count] of Object.entries({high:262144,cinematic:1048576,eco:16384,balanced:65536})){
    await page.locator('#quality').selectOption(name)
    await expect(canvas).toHaveAttribute('data-particles',String(count),{timeout:15000})
    await expect(canvas).toHaveAttribute('data-stage','0')
    await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  }
  await page.keyboard.press('Escape')
  expect(await save(page)).toEqual(before)
  expect(errors).toEqual([])
})

test('a fresh page verifies and replays a real saved collision without camera access',async({page})=>{
  test.setTimeout(100000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/vision\.worker|\.wasm|\.task/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected camera')}})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?seed=42&view=system')
  await page.locator('#stage').click()
  await expect(page.locator('#impactNote')).toContainText('shattered',{timeout:16000})
  await page.locator('#orbits').click()
  const run=await save(page)
  expect(run.events[0].kind).toBe('shatter')
  expect(run.commands.map(c=>c.action.type)).toEqual(['create','create'])
  expect(JSON.stringify(run)).not.toMatch(/landmarks|video|image|webcam|pointer|clientX/i)
  await page.goto('/?scene=sandbox')
  await page.locator('#settings').click()
  await page.locator('#showFiles').click()
  const choose=(data:Recording)=>page.locator('#replayFile').setInputFiles({
    name:'run.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  })
  await choose({...run,events:[]})
  await expect(page.locator('#fileStatus')).toContainText('unchanged')
  await expect(page.locator('#sceneName')).toHaveText('Sandbox')
  await expect(page.locator('#planets button')).toHaveCount(0)
  await choose(run)
  await expect(page.locator('#playback')).toBeVisible({timeout:15000})
  await expect(page.locator('#playback')).toBeHidden({timeout:20000})
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  const result=await save(page)
  expect(result).toEqual(run)
  expect(errors).toEqual([])
})

test('65,536 GPU tracers bend, repeat on reset and leave the same bodies as analytic dust',async({page},info)=>{
  test.setTimeout(150000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:920,height:560})
  await page.addInitScript(()=>{
    // Use an exact 30 Hz display clock. Sample tracer velocity at two steps
    // from the second float attachment during the real WebGL draw.
    const pending=new Map<number,FrameRequestCallback>()
    let id=0,time=0
    window.requestAnimationFrame=cb=>{pending.set(++id,cb);return id}
    window.cancelAnimationFrame=n=>{pending.delete(n)}
    const samples:number[][]=[]
    const proto=WebGL2RenderingContext.prototype
    const draw=proto.drawElements
    let updates=0
    proto.drawElements=function(mode,count,type,offset){
      draw.call(this,mode,count,type,offset)
      if(count!==6||this.getParameter(this.VIEWPORT)[2]!==256||this.getParameter(this.DRAW_BUFFER1)!==this.COLOR_ATTACHMENT1)return
      if(![0,90].includes(updates++))return
      const v=new Float32Array(4)
      this.readBuffer(this.COLOR_ATTACHMENT1)
      this.readPixels(13,12,1,1,this.RGBA,this.FLOAT,v)
      this.readBuffer(this.COLOR_ATTACHMENT0)
      samples.push([...v])
    }
    Object.assign(window,{samples,advance(n:number){
      for(let i=0;i<n;i++){
        time+=1000/30
        const next=Array.from(pending.values())
        pending.clear()
        next.forEach(cb=>cb(time))
      }
    }})
  })
  const step=(n=1)=>page.evaluate(n=>(window as any).advance(n),n)
  const run=async()=>{
    await page.evaluate(()=>document.querySelector<HTMLButtonElement>('#orbits')!.click())
    await step()
    for(let i=0;i<18;i++)await step(10)
    await page.evaluate(()=>document.querySelector<HTMLButtonElement>('#orbits')!.click())
    await step()
    await expect(page.locator('time')).toHaveText('00:06.0')
  }
  await page.goto('/?scene=galaxy')
  // A fixed 30 Hz test clock otherwise makes adaptive quality lower the
  // backing resolution mid-run, invalidating a pixel comparison on reset.
  await page.evaluate(()=>{document.querySelector<HTMLInputElement>('#adaptive')!.checked=false})
  await step()
  const canvas=page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-dust','gpu')
  await expect(canvas).toHaveAttribute('data-particles','65536')
  const initial=await page.screenshot()
  await run()
  const bridge=await page.screenshot({path:info.outputPath('bridge.png')})
  expect(initial.equals(bridge)).toBe(false)
  const velocities=await page.evaluate(()=>(window as any).samples)
  expect(velocities).toHaveLength(2)
  expect(velocities[0]).not.toEqual(velocities[1])
  // Compare the sky before opening the modal, which moves keyboard focus.
  await page.keyboard.press('r')
  await step()
  expect(await sameScene(page,initial,await page.screenshot())).toBe(true)
  await run()
  expect(await sameScene(page,bridge,await page.screenshot())).toBe(true)
  const gpu=await save(page)
  await page.goto('/?scene=galaxy&dust=analytic')
  await page.evaluate(()=>{document.querySelector<HTMLInputElement>('#adaptive')!.checked=false})
  await step()
  await expect(canvas).toHaveAttribute('data-dust','analytic')
  await expect(canvas).toHaveAttribute('data-particles','16384')
  await run()
  expect((await save(page)).snapshot).toEqual(gpu.snapshot)
  expect(errors).toEqual([])
})
