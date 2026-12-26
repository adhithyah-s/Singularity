import { expect,test } from './fixtures'
import { readFile } from 'node:fs/promises'

test('the guided minute uses live physics without camera permissions and can be interrupted',async({page})=>{
  test.setTimeout(120000)
  const problems:string[]=[]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('request',r=>{if(/vision\.worker|\.wasm|\.task/.test(r.url()))problems.push(r.url())})
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected video request')}
    // Feed 50 ms frames to the actual animation loop, including the clock,
    // charge timer and interpolation. Keep Playwright's own timers untouched.
    const raf=window.requestAnimationFrame.bind(window)
    let time=0,previous=-1
    window.requestAnimationFrame=cb=>raf(now=>{
      if(now!==previous){previous=now;time+=50}
      cb(time)
    })
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:800,height:500})
  await page.goto('/?seed=42')
  const tour=page.locator('#tour')
  const labels=page.locator('#planets button')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  await page.locator('#demo').click()
  await expect(tour).toBeVisible()
  await expect(page.locator('#mass span')).toBeVisible({timeout:30000})
  await page.keyboard.press('Escape')
  await expect(page.locator('#mass span')).toBeHidden()
  await expect(tour).toBeHidden()
  await page.keyboard.press('r')
  await expect(labels).toHaveText(['Cinder','Pelagos','Vesper'])
  await page.locator('#demo').click()
  await expect(labels).toHaveText(['Cinder','Pelagos','Vesper','Aster'],{timeout:32000})
  await expect(page.locator('#scaleReadout')).toContainText('System scale',{timeout:18000})
  await expect(page.locator('#planets .hole')).toHaveCount(1,{timeout:18000})
  await expect(page.locator('#impactNote')).toContainText('captured Sun',{timeout:12000})
  await expect(page.locator('#impactNote')).toContainText('Solace',{timeout:15000})
  await expect(tour).toBeHidden({timeout:14000})
  await expect(labels).toHaveText(['Cinder','Pelagos','Vesper'])
  await expect(page.locator('time')).toHaveText('00:00.0')
  await expect(page.locator('#tracking')).toBeHidden()
  expect(problems).toEqual([])
})

test('clean PNGs ignore controls and the preview, preserve a paused image and support fullscreen',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:960,height:540})
  await page.goto('/?view=system&seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  async function download(key=false){
    const save=page.waitForEvent('download')
    if(key)await page.keyboard.press('p')
    else await page.locator('#snapshot').click()
    const image=await save
    expect(image.suggestedFilename()).toMatch(/^Singularity-system-\d+\.png$/)
    return readFile(await image.path())
  }
  const a=await download()
  expect(a.readUInt32BE(16)).toBe(960)
  expect(a.readUInt32BE(20)).toBe(540)
  expect(a.length).toBeGreaterThan(50000)
  await page.keyboard.press('h')
  await page.evaluate(()=>{
    const preview=document.querySelector('video')!
    preview.parentElement!.hidden=false
    preview.hidden=false
    preview.style.background='red'
  })
  expect((await download(true)).equals(a)).toBe(true)
  await page.keyboard.press('h')
  if(await page.locator('#fullscreen').isVisible()){
    await page.keyboard.press('f')
    await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true)
    await page.keyboard.press('f')
    await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false)
  }
})
