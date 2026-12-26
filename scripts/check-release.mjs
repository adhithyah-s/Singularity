// Verify the archive produced by scripts/package.ps1 on Windows.
import {mkdir,mkdtemp,readFile,readdir,stat} from 'node:fs/promises'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {join,resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'

await mkdir('.browser-check',{recursive:true})
const folder=await mkdtemp(resolve('.browser-check','unpacked-'))
execFileSync('tar.exe',['-xf',resolve('release','Singularity-Windows.zip')],{cwd:folder,windowsHide:true})
const startup=await readFile(join(folder,'Start Singularity.cmd'),'utf8')
assert.match(startup,/node\.exe scripts\\serve\.mjs --open/)
for(const name of ['README.md','docs/benchmark.json','docs/auto.json','docs/recording.json',
  'docs/lava.json','docs/screenshots/lava-world-1366.png','docs/screenshots/lava-fountains-1366.png',
  'docs/screenshots/planetary-nebula-1366.png','docs/screenshots/white-dwarf-1366.png',
  'docs/screenshots/lensing-1366.png','dist/licenses/mediapipe-NOTICE.txt','dist/licenses/three-MIT.txt']){
  assert.ok((await stat(join(folder,name))).size>0,name)
}
const vision=(await readdir(join(folder,'dist/assets'))).find(name=>/^vision-[0-9a-f]{16}$/.test(name))
assert.ok(vision)
assert.deepEqual(await readFile(join(folder,'dist/assets',vision,'models/hand_landmarker.task')),
  await readFile('public/models/hand_landmarker.task'))
const server=spawn(process.execPath,['scripts/serve.mjs'],{
  cwd:folder,env:{...process.env,PORT:'4193'},windowsHide:true,stdio:['ignore','pipe','inherit']
})
const base='http://localhost:4193'
let browser
try{
  const started=await Promise.race([once(server.stdout,'data'),once(server,'exit')])
  assert.ok(String(started[0]).includes(base),'Server failed to start')
  for(const channel of ['chrome','msedge']){
    browser=await chromium.launch({channel})
    const context=await browser.newContext({permissions:[],serviceWorkers:'block',reducedMotion:'reduce'})
    const errors=[],assets=new Set()
    await context.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin===base){assets.add(url.pathname);return route.continue()}
      errors.push(url.href)
      return route.abort()
    })
    const page=await context.newPage()
    page.setDefaultTimeout(55000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',res=>{if(!res.ok())errors.push(res.status()+' '+res.url())})
    page.on('console',m=>{
      if(m.type()==='error'&&!m.text().includes('INFO: Created TensorFlow Lite XNNPACK delegate for CPU.'))errors.push(m.text())
    })
    const home=await page.goto(base+'/?scene=event-horizon&seed=42')
    assert.match(home.headers()['content-security-policy'],/connect-src 'self'/)
    assert.match(home.headers()['permissions-policy'],/microphone=\(\)/)
    await page.waitForSelector('canvas[data-ready=true]')
    const save=page.waitForEvent('download')
    await page.keyboard.press('p')
    const png=await save
    assert.ok((await stat(await png.path())).size>4096)
    await png.delete()
    for(const [scene,effect] of [['planetary-nebula','3 gas shells'],['white-dwarf','48,000 fragments'],['lava-world',''],['lava-fountains','24,000 droplets']]){
      await page.goto(base+'/?scene='+scene+'&seed=42')
      await page.waitForSelector('canvas[data-ready=true]')
      assert.equal(await page.locator('body').getAttribute('data-scene'),scene)
      assert.equal(await page.locator('canvas').getAttribute('data-effect'),effect)
      assert.equal(await page.locator('#hands').getAttribute('aria-pressed'),'false')
    }
    await page.goto(base+'/?view=system&seed=42&check=hands')
    await page.waitForSelector('#beginCheck')
    assert.equal(await page.locator('#hands').getAttribute('aria-pressed'),'false')
    for(let i=0;i<2;i++){
      assets.clear()
      if(i)await page.reload()
      else await page.goto(base+'/diagnostics.html')
      await page.waitForFunction(()=>document.querySelector('#vision').textContent==='Inference passed')
      assert.equal(await page.locator('#graphics').textContent(),'Frame rendered')
      assert.ok(assets.has('/assets/'+vision+'/models/hand_landmarker.task'))
      assert.ok(Array.from(assets).some(path=>path.endsWith('.wasm')))
      assert.ok(Array.from(assets).some(path=>path.includes('vision.worker')))
    }
    assert.deepEqual(errors,[])
    console.log(channel,'passed. Event Horizon, both remnant and lava scenes, PNG, headers, guided check, tracking worker and reload all verified.')
    await browser.close()
    browser=undefined
  }
}finally{
  server.kill()
  await browser?.close()
}
