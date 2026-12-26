import { expect,test } from './fixtures'
import { readFile } from 'node:fs/promises'
import { sameScene } from './scenePixels'

test('each scene and reset restores its clean frame twice without reloading',async({page})=>{
  test.setTimeout(130000)
  const problems:string[]=[]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))problems.push(m.text())})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:900,height:520})
  await page.goto('/?seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  const canvas=await page.locator('canvas').elementHandle()
  const original=new Map<string,Buffer>()
  const output=async()=>{
    const pending=page.waitForEvent('download')
    await page.keyboard.press('p')
    return readFile(await (await pending).path())
  }
  for(let round=0;round<2;round++){
    for(const [id,labels] of Object.entries({
      'binary-dawn':['Sirius','Vega'],'event-horizon':['Black hole','Lyra'],
      'twin-moons':['Vesper','Aster','Lyra'],
      'comet-passage':['Aster'],
      'meteor-shower':['Pelagos'],
      'polar-night':['Vesper'],'storm-eye':['Vesper'],
      protostar:['Sirius'],'stellar-jets':['Sirius'],
      'neutron-binary':['Sirius','Vega'],kilonova:['Sirius','Vega'],
      'lava-world':['Cinder'],'lava-fountains':['Cinder'],
      'planetary-nebula':['Sirius'],'white-dwarf':['Sirius'],
      sandbox:[],'first-light':['Cinder','Pelagos','Vesper']
    })){
      await page.locator('#scenes').click()
      await page.locator('#library [data-scene="'+id+'"]').click()
      await expect(page.locator('#library')).toBeHidden()
      await expect(page.locator('#planets button')).toHaveText(labels)
      await expect(page.locator('time')).toHaveText('00:00.0')
      await expect(page.locator('#impactNote')).toBeHidden()
      await expect(page.locator('#charge')).toBeHidden()
      await expect(page.locator('#mass span')).toBeHidden()
      const shot=await output()
      if(!round)original.set(id,shot)
      else expect(await sameScene(page,original.get(id)!,shot),id+' switch').toBe(true)
      if(id==='sandbox'){
        await page.keyboard.press('2')
        await page.mouse.move(280,220)
        await page.mouse.down()
        await expect(page.locator('#mass span')).toBeVisible()
        await page.mouse.up()
        await expect(page.locator('#planets .stellar')).toHaveText('Sirius')
      }
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('r')
      await expect(page.locator('#planets button')).toHaveText(labels)
      await expect(page.locator('time')).toHaveText('00:00.0')
      expect(await sameScene(page,shot,await output()),id+' reset').toBe(true)
    }
  }
  expect(await canvas?.evaluate(c=>c===document.querySelector('canvas'))).toBe(true)
  expect(problems).toEqual([])
})

test('changing scenes cancels a pending charge and abandons the old trajectories',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?scene=binary-dawn')
  await expect(page.locator('#planets .stellar')).toHaveCount(2)
  await page.mouse.move(220,230)
  await page.keyboard.down('b')
  await expect(page.locator('#charge')).toBeVisible()
  await page.locator('#scenes').click()
  await page.locator('#library [data-scene=sandbox]').click()
  await page.keyboard.up('b')
  await expect(page.locator('#charge')).toBeHidden()
  await page.locator('#orbits').click()
  await page.waitForFunction(()=>parseFloat(document.querySelector('time')!.dateTime.slice(2))>=1)
  await expect(page.locator('#planets button')).toHaveCount(0)
  await expect(page.locator('#forecast')).toBeDisabled()
  await page.reload()
  await expect(page.locator('#sceneName')).toHaveText('Sandbox')
  await expect(page.locator('#planets button')).toHaveCount(0)
})
