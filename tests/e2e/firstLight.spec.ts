import { test, expect } from './fixtures'

test('First Light renders a stable scene without camera or model requests', async ({page}, info) => {
  test.setTimeout(120_000)
  await page.emulateMedia({reducedMotion:'reduce'})
  const errors:string[]=[]
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if(m.type()==='error') errors.push(m.location().url + ' ' + m.text()) })
  page.on('request', req => {
    if (new URL(req.url()).hostname !== 'localhost' || /\.wasm|\.task|vision\.worker/.test(req.url()))
      errors.push(req.url())
  })
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      console.error('Unexpected camera request')
      throw Error('Unexpected camera request')
    }
  })
  const canvas = page.locator('canvas')
  for (const [width,height] of [[1366,768],[1920,1080],[390,844]]) {
    await page.setViewportSize({width,height})
    await page.goto('/?seed=42')
    await expect(canvas).toHaveAttribute('data-ready','true')
    await expect(canvas).toHaveAttribute('data-motion','still')
    await expect(page.locator('#problem')).toBeHidden()
    const shot = await page.screenshot({path:info.outputPath('first-light-'+width+'.png')})
    if(width!==390){
      for(let i=0;i<2;i++){
        await page.reload()
        await expect(canvas).toHaveAttribute('data-ready','true')
        const next = await page.screenshot()
        expect(next.equals(shot),'Same frame after reload').toBe(true)
      }
    }
  }
  expect(errors).toEqual([])
  await page.locator('#settings').click()
  await page.getByRole('link',{name:'System check'}).click()
  await expect(page).toHaveURL(/diagnostics\.html$/)
})
