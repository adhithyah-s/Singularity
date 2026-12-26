import {readFile} from 'node:fs/promises'
import {test,expect,type Page} from './fixtures'

test.use({reducedMotion:'reduce',viewport:{width:960,height:600},deviceScaleFactor:.65})
const key='singularity.autosave.v1'
const saved=(page:Page)=>page.evaluate(key=>localStorage.getItem(key),key)

async function exportSystem(page:Page){
  await page.locator('#settings').click()
  await page.locator('#showFiles').click()
  const download=page.waitForEvent('download')
  await page.locator('#saveRun').click()
  const text=await readFile(await (await download).path(),'utf8')
  await page.keyboard.press('Escape')
  return text
}

async function createStar(page:Page){
  await page.locator('#starTool').click()
  await page.mouse.move(475,270)
  await page.mouse.down()
  await expect(page.locator('#mass span')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator('#planets .stellar')).toHaveCount(1)
}

test('recover a local system after refresh and tab closure, without a demo overwriting the save',async({page,context})=>{
  await page.goto('/?scene=sandbox&seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  expect(await saved(page)).toBeNull()
  await createStar(page)
  await expect.poll(()=>saved(page)).toContain('sandbox')
  await page.locator('#orbits').click()
  await expect(page.locator('time')).not.toHaveText('00:00.0')
  await page.locator('#orbits').click()
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  const before=await exportSystem(page)
  expect(await saved(page)).toEqual(before)
  const time=await page.locator('time').textContent()
  expect(before).not.toMatch(/landmarks|webcam|video|pointer|clientX/i)
  await page.reload()
  await expect(page.locator('#planets button')).toHaveCount(0)
  await page.locator('#recoverNow').click()
  await expect(page.locator('#planets .stellar')).toHaveCount(1)
  await expect(page.locator('time')).toHaveText(time!)
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  expect(await saved(page)).toEqual(before)
  expect(await exportSystem(page)).toEqual(before)
  await page.close()
  const reopened=await context.newPage()
  await reopened.goto('/?seed=24')
  await reopened.locator('#dismissRecovery').click()
  await reopened.locator('#demo').click()
  await expect(reopened.locator('#tour')).toBeVisible()
  await reopened.keyboard.press('Escape')
  expect(await saved(reopened)).toEqual(before)
  await reopened.locator('#settings').click()
  await reopened.locator('#showFiles').click()
  await reopened.locator('#restoreRun').click()
  await expect(reopened.locator('#sceneName')).toHaveText('Sandbox')
  await expect(reopened.locator('#planets .stellar')).toHaveCount(1)
  await expect(reopened.locator('#hands')).toHaveAttribute('aria-pressed','false')
})

test('corrupt local saves never replace a scene',async({page})=>{
  await page.addInitScript(key=>localStorage.setItem(key,'{"bad":true}'),key)
  await page.goto('/?scene=event-horizon')
  await page.locator('#recoverNow').click()
  await expect(page.locator('#fileStatus')).toContainText('unchanged')
  await expect(page.locator('#sceneName')).toHaveText('Event Horizon')
})

test('storage failures leave editing and manual downloads available',async({page})=>{
  await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota exceeded')}})
  await page.goto('/?scene=sandbox')
  await createStar(page)
  await page.locator('#settings').click()
  await page.locator('#showFiles').click()
  await expect(page.locator('#autosaveStatus')).toContainText('Autosave unavailable')
  const download=page.waitForEvent('download')
  await page.locator('#saveRun').click()
  expect((await download).suggestedFilename()).toMatch(/sandbox.*json/)
})

test('social previews serve a wide First Light image',async({page})=>{
  await page.goto('/')
  const url=await page.locator('meta[property="og:image"]').getAttribute('content')
  expect(url).toBe('https://singularity-orbits.vercel.app/first-light.jpg')
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content',url!)
  const size=await page.evaluate(async path=>{
    const image=new Image()
    image.src=path
    await image.decode()
    return [image.naturalWidth,image.naturalHeight]
  },new URL(url!).pathname)
  expect(size).toEqual([1200,630])
})
