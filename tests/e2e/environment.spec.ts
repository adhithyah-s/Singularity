import { expect, test } from './fixtures'

test('renders with WebGL 2 and runs local video inference', async ({page, context}) => {
  const external: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === 'localhost') return route.continue()
    external.push(url.href)
    return route.abort()
  })
  const errors:string[]=[]
  page.on('console',msg=>{
    if(msg.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')return
    if(msg.type()==='error'||/GL_INVALID|Shader Error/.test(msg.text()))errors.push(msg.text())
  })
  page.on('pageerror',error=>errors.push(error.message))
  const cdp=await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
  for(let pass=0;pass<2;pass++){
    const assets=['vision.worker','.wasm','hand_landmarker.task'].map(part=>
      page.waitForResponse(r=>r.url().includes(part)&&r.ok()))
    const document=await (pass?page.reload():page.goto('/diagnostics.html'))
    expect(document?.headers()['content-security-policy']).toContain("connect-src 'self'")
    expect(document?.headers()['permissions-policy']).toContain('microphone=()')
    const [worker,wasm,model]=await Promise.all(assets)
    for(const file of [wasm,model])expect(new URL(file.url()).pathname).toMatch(/^\/assets\/vision-[a-f0-9]{16}\//)
    expect(worker.headers()['content-security-policy']).toContain("connect-src 'self'")
    await expect(page.locator('#graphics')).toHaveText('Frame rendered')
    await expect(page.locator('#vision')).toHaveText('Inference passed', {timeout:35000})
  }
  await page.goto('/?view=system&seed=42')
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  await page.reload()
  await expect(page.locator('canvas')).toHaveAttribute('data-ready','true')
  expect(external).toEqual([])
  expect(errors).toEqual([])
})

test('graphics recovery resumes a paused sky with the same bodies',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/?scene=galaxy&seed=42')
  const canvas=page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-ready','true')
  const bodies=await page.locator('#planets button').allTextContents()
  await page.evaluate(()=>{
    const canvas=document.querySelector('canvas')!
    const ext=canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
    canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),750),{once:true})
    ext.loseContext()
  })
  await expect(page.locator('#problem')).toBeVisible()
  await expect(canvas).toHaveAttribute('data-ready','true',{timeout:15000})
  await expect(page.locator('#problem')).toBeHidden()
  expect(await page.locator('#planets button').allTextContents()).toEqual(bodies)
  await page.locator('#orbits').click()
  await expect(page.locator('time')).not.toHaveText('00:00.0')
  expect(errors).toEqual([])
})

test('a missing WebGL context offers diagnostics',async({page})=>{
  await page.addInitScript(()=>{
    const proto=HTMLCanvasElement.prototype
    const original=proto.getContext
    Object.defineProperty(proto,'getContext',{value:function(kind:string,...args:unknown[]){
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args])
    }})
  })
  await page.goto('/')
  await expect(page.locator('#problem')).toContainText('needs WebGL 2')
  await expect(page.locator('#problem a')).toBeVisible()
})

test('unrelated startup failures do not blame WebGL',async({page})=>{
  await page.addInitScript(()=>{
    WebGL2RenderingContext.prototype.getParameter=()=>{throw Error('Unexpected initialization error')}
  })
  await page.goto('/')
  await expect(page.locator('#problem')).toContainText('Reload the page')
  await expect(page.locator('#problem')).not.toContainText('needs WebGL')
  await expect(page.locator('#problem a')).toBeVisible()
})
