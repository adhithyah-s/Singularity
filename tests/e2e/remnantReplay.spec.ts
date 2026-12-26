import {test,expect} from './fixtures'
import {readFile} from 'node:fs/promises'

test('remnant scenes survive twenty switches and a saved run without growing GPU resources',async({page})=>{
  test.setTimeout(90000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:900,height:540})
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('Unexpected capture')}
  })
  await page.goto('/?scene=white-dwarf&seed=42')
  const canvas=page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-effect','48,000 fragments')
  const resources=await page.evaluate(async()=>{
    const values:string[]=[]
    const c=document.querySelector('canvas')!
    const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
    for(let i=0;i<20;i++){
      const id=i%2===0?'planetary-nebula':'white-dwarf'
      document.querySelector<HTMLButtonElement>('#scenes')!.click()
      document.querySelector<HTMLButtonElement>('#library [data-scene="'+id+'"]')!.click()
      await frame()
      await frame()
      if(document.body.dataset.scene!==id||c.dataset.ready!=='true')throw Error('Failed to switch to '+id)
      values.push(c.dataset.resources!)
    }
    return values
  })
  expect(resources[1]).toMatch(/^\d+\/\d+$/)
  expect(new Set(resources.slice(1)).size).toBe(1)
  const clickMenu=async()=>{
    await page.locator('#settings').click()
    await page.locator('#showFiles').click()
  }
  const save=async()=>{
    await clickMenu()
    const download=page.waitForEvent('download')
    await page.locator('#saveRun').click()
    const file=await download
    await page.keyboard.press('Escape')
    return file
  }
  await page.locator('#orbits').click()
  await page.waitForFunction(()=>parseFloat(document.querySelector('time')!.dateTime.slice(2))>=1.5)
  await page.locator('#orbits').click()
  const first=await save()
  await page.goto('/?scene=planetary-nebula&seed=42')
  await expect(canvas).toHaveAttribute('data-effect','3 gas shells')
  await clickMenu()
  await page.locator('#replayFile').setInputFiles(await first.path())
  await expect(page.locator('#sceneName')).toHaveText('White Dwarf')
  await expect(page.locator('#playback')).toBeHidden({timeout:15000})
  await expect(canvas).toHaveAttribute('data-effect','48,000 fragments')
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  const second=await save()
  const load=async(path:string)=>JSON.parse(await readFile(path,'utf8'))
  expect(await load(await second.path())).toEqual(await load(await first.path()))
})
