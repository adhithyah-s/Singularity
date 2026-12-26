import {test,expect} from './fixtures'

test('twenty resets retain one render loop, stable listeners and one in-flight camera frame',async({page,context})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:820,height:540})
  await page.addInitScript(()=>{
    const stats={busy:0,peak:0,processed:0,streams:0,workers:0,peakFrames:0}
    Object.assign(window,{stats})
    const request=window.requestAnimationFrame.bind(window)
    const cancel=window.cancelAnimationFrame.bind(window)
    const pending=new Set<number>()
    window.requestAnimationFrame=cb=>{
      const id=request(t=>{pending.delete(id);cb(t)})
      pending.add(id)
      stats.peakFrames=Math.max(stats.peakFrames,pending.size)
      return id
    }
    window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)}
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas')
      const stream=canvas.captureStream(30)
      stats.streams++
      const timer=setInterval(()=>{
        canvas.getContext('2d')!.fillRect(0,0,300,150)
        if(!stream.active){stats.streams--;clearInterval(timer)}
      },33)
      return stream
    }
    Object.defineProperty(window,'Worker',{value:class {
      onmessage!:(event:{data:unknown})=>void
      timer=0
      constructor(){
        stats.workers++
        this.timer=window.setTimeout(()=>this.onmessage({data:{ok:true}}),10)
      }
      terminate(){clearTimeout(this.timer);stats.workers--;stats.busy=0}
      postMessage({frame,time}:{frame:ImageBitmap,time:number}){
        frame.close()
        stats.peak=Math.max(stats.peak,++stats.busy)
        this.timer=window.setTimeout(()=>{
          stats.busy--
          stats.processed++
          this.onmessage({data:{width:300,height:150,time,hands:[]}})
        },90)
      }
    }})
  })
  await page.goto('/?view=system&seed=42')
  await page.locator('#hands').click()
  await page.waitForFunction(()=>(window as any).stats.processed>=2,undefined,{polling:100})
  const cdp=await context.newCDPSession(page)
  async function counters(){
    await cdp.send('HeapProfiler.collectGarbage')
    const {jsEventListeners}=await cdp.send('Memory.getDOMCounters')
    return {jsEventListeners,resources:await page.locator('canvas').getAttribute('data-resources')}
  }
  async function cycle(count:number){
    await page.evaluate(async count=>{
      const click=(selector:string)=>document.querySelector<HTMLButtonElement>(selector)!.click()
      const wait=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
      for(let i=0;i<count;i++){
        click('#stage')
        await wait()
        click('#orbits')
        await wait()
        click('#restart')
        await wait()
      }
    },count)
  }
  await cycle(2)
  const before=await counters()
  await cycle(20)
  const after=await counters()
  expect(after.resources).toEqual(before.resources)
  expect(after.jsEventListeners).toBeLessThanOrEqual(before.jsEventListeners+3)
  await page.locator('#stopHands').click()
  await page.waitForFunction(()=>(window as any).stats.streams===0,undefined,{polling:100})
  const stats=await page.evaluate(()=>(window as any).stats)
  expect(stats).toMatchObject({workers:0,peak:1,busy:0})
  // At most the scene callback and this test's own frame fence.
  expect(stats.peakFrames).toBeLessThanOrEqual(2)
})

test('quality, motion and the scene dialog are keyboard accessible',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?view=system&seed=42')
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  await page.locator('#scenes').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#library [data-scene=first-light]')).toBeFocused()
  await page.locator('#showQuality').click()
  await page.keyboard.press('Home')
  await expect(page.locator('#quality')).toHaveValue('eco')
  await page.keyboard.press('Tab')
  await expect(page.locator('#adaptive')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.locator('#adaptive')).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(page.locator('#scenes')).toBeFocused()
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
})
