import { test,expect } from './fixtures'
import { sameScene } from './scenePixels'

test('Twin Moons opens with a transit, follows either moon and resets to Vesper',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:1366,height:768})
  await page.goto('/?scene=twin-moons')
  const forecast=page.locator('#forecast')
  await expect(forecast).toHaveValue('Vesper')
  const crop=()=>page.screenshot({clip:{x:556,y:288,width:254,height:192}})
  const transit=await crop()
  for(const name of ['Aster','Lyra']){
    await forecast.selectOption(name)
    await expect(page.locator('#planets [aria-pressed=true]')).toHaveText(name)
    await expect.poll(async()=>sameScene(page,transit,await crop())).toBe(false)
  }
  await page.keyboard.press('r')
  await expect(forecast).toHaveValue('Vesper')
  await expect.poll(async()=>sameScene(page,transit,await crop())).toBe(true)
  await page.keyboard.press('Home')
  await expect(page.locator('#planets button:visible')).toHaveText(['Vesper'])
})

test('tracked surfaces are distinct, advance with the clock and return on reset',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:960,height:540})
  await page.goto('/?view=system&seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  await page.locator('#adaptive').evaluate((el:HTMLInputElement)=>{el.checked=false})
  // This crop stays inside even Cinder at maximum zoom. Exclude the orbit
  // forecast, labels and starfield so they cannot stand in for surface motion.
  const surface=()=>page.screenshot({clip:{x:428,y:225,width:104,height:90}})
  const initial:Buffer[]=[]
  for(const name of ['Cinder','Pelagos','Vesper']){
    if(initial.length)await page.keyboard.press('Home')
    const label=page.locator('#planets button').filter({hasText:name})
    await label.click()
    await expect(label).toHaveAttribute('aria-pressed','true')
    for(let i=0;i<13;i++)await page.keyboard.press('=')
    await page.mouse.move(0,0)
    await page.waitForTimeout(200)
    const before=await surface()
    for(const other of initial)expect(await sameScene(page,before,other)).toBe(false)
    initial.push(before)
    await page.locator('#orbits').click()
    await page.waitForFunction(()=>document.querySelector('time')!.textContent!>='00:00.6')
    await page.locator('#orbits').click()
    const frozen=await surface()
    expect(await sameScene(page,before,frozen)).toBe(false)
    await page.waitForTimeout(180)
    expect(await sameScene(page,frozen,await surface())).toBe(true)
    await page.keyboard.press('r')
    await expect.poll(async()=>sameScene(page,before,await surface())).toBe(true)
  }
})
