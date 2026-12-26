import {test,expect} from './fixtures'

test('a saved video plays with the local mix, excludes overlays and releases both tracks',async({page,context})=>{
  test.setTimeout(120000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize({width:960,height:540})
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{document.body.dataset.requested='1';throw Error('Unexpected capture')}
    const start=MediaRecorder.prototype.start
    MediaRecorder.prototype.start=function(...args){
      Object.assign(window,{clipTracks:this.stream.getTracks()})
      start.apply(this,args)
    }
  })
  await page.goto('/?view=system&seed=42')
  await page.locator('#sound').click()
  await page.locator('#settings').click()
  await page.locator('#adaptive').uncheck()
  await page.locator('#showFiles').click()
  await page.locator('#record').click()
  await expect(page.locator('#recording')).toBeVisible()
  expect(await page.evaluate(()=>document.querySelector('#recording')!.getBoundingClientRect().bottom
    <document.querySelector('#reset')!.getBoundingClientRect().top)).toBe(true)
  await page.evaluate(()=>{
    const overlay=document.createElement('div')
    overlay.style.cssText='position:fixed;inset:0 60% 60% 0;background:lime;z-index:99'
    document.body.append(overlay)
  })
  await page.waitForTimeout(3200)
  const download=page.waitForEvent('download')
  await page.keyboard.press('v')
  const clip=await download
  expect(clip.suggestedFilename()).toMatch(/\.(webm|mp4)$/)
  expect(await page.evaluate(()=>(window as any).clipTracks.map((t:MediaStreamTrack)=>
    t.kind+':'+t.readyState).sort())).toEqual(['audio:ended','video:ended'])
  await expect(page.locator('body')).not.toHaveAttribute('data-requested')
  // Play the actual downloaded bytes in a separate blank document.
  const viewer=await context.newPage()
  await viewer.setContent('<input type=file><video muted></video>')
  await viewer.locator('input').setInputFiles(await clip.path())
  const decoded=await viewer.evaluate(async()=>{
    const file=document.querySelector('input')!.files![0]
    const video=document.querySelector('video')!
    video.src=URL.createObjectURL(file)
    await video.play()
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(video,0,0,300,150)
    const pixels=ctx.getImageData(0,0,300,150).data
    let bright=0,green=0
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>100)bright++
      if(pixels[i+1]>200&&pixels[i]<30)green++
    }
    const audio=new AudioContext()
    const wave=await audio.decodeAudioData(await file.arrayBuffer())
    const audible=wave.getChannelData(0).some(v=>Math.abs(v)>.0001)
    await audio.close()
    return {w:video.videoWidth,h:video.videoHeight,bright,green,audible}
  })
  expect(decoded).toMatchObject({w:960,h:540,green:0,audible:true})
  expect(decoded.bright).toBeGreaterThan(10)
  expect(errors).toEqual([])
})

test('a silent demo can be recorded without interrupting playback',async({page})=>{
  await page.goto('/?seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  await page.keyboard.press('v')
  await expect(page.locator('#recording')).toBeVisible()
  expect(await page.evaluate(()=>document.querySelector('#recording')!.getBoundingClientRect().bottom
    <document.querySelector('#play')!.getBoundingClientRect().top)).toBe(true)
  await page.locator('#demo').click()
  await expect(page.locator('#recording')).toHaveAttribute('title',/silently/)
  await page.waitForTimeout(1200)
  const download=page.waitForEvent('download')
  await page.keyboard.press('v')
  await download
  await expect(page.locator('#demo')).toHaveAttribute('aria-pressed','true')
})

test('a blocked automatic download can be retried and dismissed in Files',async({page})=>{
  await page.addInitScript(()=>{
    const click=HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click=function(){
      if(this.id!=='downloadClip')click.call(this)
    }
  })
  await page.goto('/?seed=42&view=system')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  await page.keyboard.press('v')
  await expect(page.locator('#recording')).toBeVisible()
  await page.waitForTimeout(1600)
  await page.locator('#recording').click()
  await page.locator('#settings').click()
  await page.locator('#showFiles').click()
  const link=page.locator('#downloadClip')
  await expect(link).toBeVisible({timeout:15000})
  const file=page.waitForEvent('download')
  await link.click()
  expect((await file).suggestedFilename()).toMatch(/\.(webm|mp4)$/)
  await page.locator('#forgetClip').click()
  await expect(link).not.toHaveAttribute('href')
  await expect(link).toBeHidden()
})

test('PNG stays available without a video encoder',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'MediaRecorder',{value:undefined}))
  await page.goto('/?seed=42')
  await page.locator('#settings').click()
  await page.locator('#showFiles').click()
  await expect(page.locator('#record')).toBeHidden()
  await expect(page.locator('#clipHint')).toContainText('PNG')
  await page.keyboard.press('Escape')
  const download=page.waitForEvent('download')
  await page.keyboard.press('p')
  expect((await download).suggestedFilename()).toMatch(/^Singularity-eclipse-\d+\.png$/)
})
