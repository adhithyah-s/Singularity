import { test,expect } from './fixtures'
import { sameScene } from './scenePixels'

for(const scene of ['comet-passage','meteor-shower','polar-night','storm-eye','protostar','stellar-jets','neutron-binary','kilonova','planetary-nebula','white-dwarf','lava-world','lava-fountains']){
  test(scene+' animates, pauses and restores the same effect after graphics recovery',async({page})=>{
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.setViewportSize({width:960,height:540})
    await page.goto('/?scene='+scene+'&seed=42')
    const canvas=page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-ready','true')
    await page.mouse.move(0,0)
    const image=()=>page.screenshot({clip:{x:110,y:155,width:730,height:265}})
    const start=await image()
    await page.locator('#orbits').click()
    await page.waitForFunction(seconds=>parseFloat(document.querySelector('time')!.dateTime.slice(2))>=seconds,scene==='kilonova'?5.1:.75)
    await page.locator('#orbits').click()
    await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
    if(scene==='kilonova'){
      await expect(page.locator('#planets button')).toHaveText(['Sirius'])
      await expect(page.locator('#impactNote')).toContainText('Kilonova')
      // The timed notice overlaps the comparison region at this viewport.
      // Let it expire on wall time while the simulation remains paused.
      await expect(page.locator('#impactNote')).toBeHidden()
    }
    const frozen=await image()
    expect(await sameScene(page,start,frozen)).toBe(false)
    await page.waitForTimeout(200)
    expect(await sameScene(page,frozen,await image())).toBe(true)
    await page.evaluate(()=>{
      const canvas=document.querySelector('canvas')!
      const ext=canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
      canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),750),{once:true})
      ext.loseContext()
    })
    await expect(page.locator('#problem')).toBeVisible()
    await expect(canvas).toHaveAttribute('data-ready','true',{timeout:15000})
    await expect.poll(async()=>sameScene(page,frozen,await image())).toBe(true)
    await page.keyboard.press('r')
    await expect.poll(async()=>sameScene(page,start,await image())).toBe(true)
  })
}
