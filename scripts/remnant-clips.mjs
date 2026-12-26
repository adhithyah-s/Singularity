// Exercise the shipped player, orbit controls, video export and decoder.
// No scene overrides, audio input or webcam. Use the same clips for review.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const scenes=[['planetary-nebula','Planetary-Nebula'],['white-dwarf','White-Dwarf']]
const server=await preview({preview:{host:'localhost',port:4189,strictPort:true}})
let browser
try{
  await mkdir('release',{recursive:true})
  browser=await chromium.launch({channel:'chrome'})
  for(const [scene,label] of scenes){
    if(process.argv.includes('--nebula-only')&&scene!=='planetary-nebula')continue
    const page=await browser.newPage({viewport:{width:1366,height:768},permissions:[],reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
    await page.addInitScript(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected capture')}
    })
    await page.goto('http://localhost:4189/?scene='+scene+'&seed=42')
    await page.waitForSelector('canvas[data-ready=true]')
    await page.locator('#scenes').click()
    await page.locator('#adaptive').uncheck()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(950)
    await page.keyboard.press('r')
    await page.keyboard.press('h')
    await page.mouse.move(208,400)
    await page.mouse.down({button:'right'})
    await page.keyboard.press('v')
    await page.waitForSelector('#recording:not([hidden])',{state:'attached'})
    assert.match(await page.locator('#recording').getAttribute('title'),/silently/)
    await page.evaluate(async scene=>{
      // Move the held pointer on animation frames. Preserve the player's
      // own camera damping and zoom limits, even when the GPU slows down.
      const canvas=document.querySelector('canvas')
      const nebula=scene==='planetary-nebula'
      const start=performance.now()
      let zoom=0
      await new Promise(resolve=>requestAnimationFrame(function pan(t){
        const u=Math.max(0,Math.min(1,(t-start)/11500))
        const ease=u*u*u*(u*(u*6-15)+10)
        const wave=Math.sin(Math.PI*u)**2
        const clientX=208+ease*(nebula?840:730)
        const clientY=400-wave*(nebula?215:280)
        canvas.dispatchEvent(new PointerEvent('pointermove',{
          pointerId:1,pointerType:'mouse',buttons:2,clientX,clientY,bubbles:true
        }))
        const target=wave*(nebula?-.105:.16)
        canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:(zoom-target)/.0011,cancelable:true}))
        zoom=target
        if(u<1)requestAnimationFrame(pan)
        else resolve()
      }))
    },scene)
    await page.mouse.up({button:'right'})
    const done=page.waitForEvent('download',{timeout:45000})
    await page.keyboard.press('v')
    const file=await done
    assert.match(file.suggestedFilename(),/\.webm$/i)
    const path='release/Singularity-'+label+'.webm'
    await file.saveAs(path)
    assert.deepEqual(errors,[])
    await page.close()
    const monitor=await browser.newPage()
    await monitor.setContent('<input type=file><video muted></video>')
    await monitor.locator('input').setInputFiles(path)
    const result=await monitor.evaluate(async()=>{
      const video=document.querySelector('video')
      video.src=URL.createObjectURL(document.querySelector('input').files[0])
      video.playbackRate=2
      const end=new Promise((resolve,reject)=>{
        video.onended=resolve
        video.onerror=()=>reject(Error('Could not decode clip'))
        setTimeout(()=>reject(Error('Timed out decoding clip')),30000)
      })
      await video.play()
      await end
      return {width:video.videoWidth,height:video.videoHeight,frames:video.getVideoPlaybackQuality().totalVideoFrames,
        seconds:video.currentTime}
    })
    console.log(scene,result)
    assert.equal(result.width,1366)
    assert.equal(result.height,768)
    assert.ok(result.frames>180&&result.seconds>11)
    await monitor.close()
  }
}finally{
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}