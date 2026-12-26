import { test,expect } from './fixtures'

// Keep software WebGL drawing within the live tracking time budget in CI.
test.use({deviceScaleFactor:.35})

test.beforeEach(async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:1280,height:720})
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async constraints=>{
      const state=document.body.dataset
      state.audio=String(constraints?.audio)
      state.calls=String(Number(state.calls||0)+1)
      if(state.deny)throw new DOMException('Denied','NotAllowedError')
      if(state.missing)throw new DOMException('No camera','NotFoundError')
      if(state.wait)await new Promise(r=>window.addEventListener('grant',r,{once:true}))
      const c=document.createElement('canvas')
      c.width=640
      c.height=480
      const stream=c.captureStream(30)
      const timer=setInterval(()=>{
        c.getContext('2d')!.fillRect(0,0,640,480)
        if(!stream.active){state.stopped='true';clearInterval(timer)}
      },33)
      return stream
    }
  })
})

test('guided check waits for explicit activation, reports timing and stops on Escape',async({page})=>{
  await page.goto('/?view=system&seed=42&check=hands')
  await expect(page.locator('#beginCheck')).toBeVisible()
  await expect(page.locator('body')).not.toHaveAttribute('data-calls')
  await page.locator('#beginCheck').click()
  await expect(page.locator('#handCheck h2')).toContainText('Show one open palm',{timeout:50000})
  await expect(page.locator('canvas')).toHaveAttribute('data-response',/\d/,{timeout:20000})
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
  await page.keyboard.press('Escape')
  const report=page.locator('#handCheck')
  await expect(report).toHaveAttribute('data-state','finished')
  const data=JSON.parse((await report.getAttribute('data-report'))!)
  expect(data).toMatchObject({completed:false,off:true,seen:0,throwTrials:0,fistTrials:0,accidental:null})
  expect(data.samples).toBeGreaterThan(0)
  expect(data.medianResponse).toBeGreaterThan(0)
  await expect(page.locator('body')).toHaveAttribute('data-stopped','true')
  await expect(page.locator('body')).toHaveAttribute('data-audio','false')
  await expect(page.locator('#hands')).toHaveAttribute('aria-pressed','false')
  await page.locator('#exitCheck').click()
  await expect(report).toHaveCount(0)
})

test('late detector results cannot advance the check or move the cursor',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Worker',{value:class {
      onmessage!:(event:{data:unknown})=>void
      constructor(){setTimeout(()=>this.onmessage({data:{ok:true}}),20)}
      terminate(){}
      postMessage({frame,time}:{frame:ImageBitmap,time:number}){
        frame.close()
        this.onmessage({data:{width:640,height:480,time:time-350,inference:350,hands:[{points:[]}]}})
      }
    }})
  })
  await page.goto('/?view=system&seed=42&check=hands')
  await page.locator('#beginCheck').click()
  await expect(page.locator('#handCheck h2')).toHaveText('Show one open palm')
  await expect(page.locator('canvas')).toHaveAttribute('data-stale','true')
  await expect(page.locator('canvas')).toHaveAttribute('data-tracked','0')
  await expect(page.locator('#handCursor')).toBeHidden()
  await page.locator('#exitCheck').click()
  const panel=page.locator('#handCheck')
  await expect(panel).toHaveAttribute('data-state','finished')
  const result=JSON.parse((await panel.getAttribute('data-report'))!)
  expect(result.stale).toBeGreaterThan(0)
  expect(result).toMatchObject({seen:0,off:true,medianResponse:null})
})

test('guided check can dismiss a denied camera and start over without reconnecting automatically',async({page})=>{
  await page.goto('/?view=system&seed=42&check=hands')
  await page.locator('body').evaluate(b=>b.dataset.deny='1')
  await page.locator('#beginCheck').click()
  await expect(page.locator('#handCheck h2')).toContainText('blocked')
  await expect(page.locator('#beginCheck')).toHaveText('Try again')
  await expect(page.locator('body')).toHaveAttribute('data-calls','1')
  await expect(page.locator('#hands')).toHaveAttribute('aria-pressed','false')
})

test('camera is opt-in, recovers after denial and runs the local worker',async({page})=>{
  await page.goto('/?view=system')
  const body=page.locator('body')
  const hands=page.locator('#hands')
  await expect(hands).toBeVisible()
  expect(await body.getAttribute('data-audio')).toBeNull()
  await body.evaluate(el=>el.dataset.deny='true')
  await hands.click()
  await expect(page.locator('#handStatus')).toContainText('blocked')
  await body.evaluate(el=>delete el.dataset.deny)
  await hands.click()
  await expect(body).toHaveAttribute('data-audio','false')
  await expect(page.locator('#handStatus')).toContainText('Show an open hand',{timeout:50000})
  await page.locator('#previewHands').click()
  await expect(page.locator('#tracking video')).toBeVisible()
  await page.locator('#stopHands').click()
  await expect(body).toHaveAttribute('data-stopped','true')
  await expect(page.locator('#tracking')).toBeHidden()
})

test('missing hardware and a late permission grant both leave the camera off',async({page})=>{
  await page.goto('/?view=system')
  const body=page.locator('body')
  await body.evaluate(el=>el.dataset.missing='1')
  await page.locator('#hands').click()
  await expect(page.locator('#handStatus')).toContainText('unavailable')
  await body.evaluate(el=>{delete el.dataset.missing;el.dataset.wait='1'})
  await page.locator('#hands').click()
  await page.locator('#stopHands').click()
  await page.evaluate(()=>window.dispatchEvent(new Event('grant')))
  await expect(body).toHaveAttribute('data-stopped','true')
  await expect(page.locator('#tracking')).toBeHidden()
})

test('the first load explains the wait and can be cancelled',async({page})=>{
  await page.route('**/vision.worker*.js',route=>route.fulfill({contentType:'application/javascript',body:'/* loading */'}))
  await page.goto('/?view=system')
  await page.locator('#hands').click()
  await expect(page.locator('#handStatus')).toContainText('first load')
  await page.locator('#stopHands').click()
  await expect(page.locator('body')).toHaveAttribute('data-stopped','true')
})

test('a missing model releases capture and preserves the mouse controls',async({context,page})=>{
  await context.route('**/models/hand_landmarker.task',route=>route.abort())
  await page.goto('/?view=system')
  await page.locator('#hands').click()
  await expect(page.locator('#handStatus')).toContainText('interrupted',{timeout:50000})
  await expect(page.locator('body')).toHaveAttribute('data-stopped','true')
  await page.locator('#stopHands').click()
  await page.locator('#orbits').click()
  await expect(page.locator('time')).not.toHaveText('00:00.0')
})

test('hiding the page stops a live stream and returning does not reopen it',async({page})=>{
  await page.goto('/?view=system')
  await page.locator('#hands').click()
  await expect(page.locator('canvas')).toHaveAttribute('data-inference',/\d/,{timeout:50000})
  const hide=(hidden:boolean)=>page.evaluate(value=>{
    Object.defineProperty(document,'hidden',{configurable:true,value})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await hide(true)
  await expect(page.locator('body')).toHaveAttribute('data-stopped','true')
  await hide(false)
  await expect(page.locator('#hands')).toHaveAttribute('aria-pressed','false')
  await expect(page.locator('body')).toHaveAttribute('data-calls','1')
  await expect(page.locator('canvas')).not.toHaveAttribute('data-inference')
  await expect(page.locator('#handStatus')).toContainText('Camera paused')
  await page.locator('#resumeHands').click()
  await expect(page.locator('body')).toHaveAttribute('data-calls','2')
  await page.locator('#stopHands').click()
  await expect(page.locator('#tracking')).toBeHidden()
})

test('a fist needs continuous tracking and two palms resize the actual system',async({page})=>{
  await page.addInitScript(()=>{
    function palm(x:number,fist=false){
      const points=Array.from({length:21},()=>({x,y:.34}))
      points[0].y=.66
      points[5].x-=.065
      points[17].x+=.065
      for(const i of [8,12,16,20])points[i].y=fist ? .52 : .16
      points[4]={x:x-.09,y:fist ? .51 : .24}
      return {points}
    }
    Object.defineProperty(window,'Worker',{value:class {
      onmessage!:(event:{data:unknown})=>void
      constructor(){setTimeout(()=>this.onmessage({data:{ok:true}}),20)}
      terminate(){}
      postMessage({frame,time}:{frame:ImageBitmap,time:number}){
        frame.close()
        const pose=document.body.dataset.pose
        const d=pose==='wide' ? .25 : .125
        const hands=pose==='lost'?[]:pose==='pair'||pose==='wide'?[palm(.5-d),palm(.5+d)]:[palm(.7,pose==='fist')]
        this.onmessage({data:{width:640,height:480,time,hands}})
      }
    }})
  })
  await page.goto('/?view=system&seed=42')
  const pose=(v:string)=>page.evaluate(value=>document.body.dataset.pose=value,v)
  const hole=page.locator('#planets .hole'),ring=page.locator('#charge')
  await page.locator('#hands').click()
  await expect(page.locator('#handCursor')).toBeVisible()
  await pose('fist')
  await expect(ring).not.toHaveAttribute('hidden')
  await pose('lost')
  await expect(ring).toHaveAttribute('hidden')
  await pose('fist')
  await expect(page.locator('#handStatus')).toContainText('rearm')
  await page.waitForTimeout(760)
  await expect(hole).toHaveCount(0)
  await pose('open')
  await expect(page.locator('#handCursor')).toBeVisible()
  await pose('fist')
  await expect(hole).toHaveCount(1)
  await page.keyboard.press('x')
  await page.waitForTimeout(800)
  await expect(hole).toHaveCount(0)
  const position=()=>page.locator('#planets button').first().evaluate(b=>b.style.transform)
  const initial=await position()
  await pose('pair')
  const scale=page.locator('#scaleReadout')
  await expect(scale).toContainText('1.00×')
  await pose('wide')
  await expect(scale).toContainText('2.00×')
  expect(await position()).not.toEqual(initial)
  await pose('lost')
  await expect(scale).toBeHidden()
  expect(await position()).not.toEqual(initial)
  await expect(page.locator('#clock')).toHaveAttribute('data-paused','true')
})

test('one creation per pinch and cancellation after losing the hand',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Worker',{value:class {
      onmessage!:(event:{data:unknown})=>void
      constructor(){setTimeout(()=>this.onmessage({data:{ok:true}}),20)}
      terminate(){}
      postMessage({frame,time}:{frame:ImageBitmap,time:number}){
        frame.close()
        const {pose,x}=document.body.dataset
        const center=1-Number(x||340)/1280
        const points=Array.from({length:21},()=>({x:center,y:.5}))
        points[0].y=.8
        points[5].x-=.1
        points[17].x+=.1
        const gap=pose==='pinch' ? .01 : .08
        points[4]={x:center-gap,y:.3}
        points[8]={x:center+gap,y:.3}
        this.onmessage({data:{width:640,height:480,time,hands:pose==='lost'?[]:[{points}]}})
      }
    }})
  })
  await page.goto('/?view=system&seed=42')
  await page.locator('#hands').click()
  const pose=(value:string)=>page.evaluate(v=>document.body.dataset.pose=v,value)
  const mass=page.locator('#mass')
  const planets=page.locator('#planets button')
  await expect(page.locator('#handCursor')).toBeVisible()
  for(const [i,x] of [340,470,810].entries()){
    await page.evaluate(v=>document.body.dataset.x=String(v),x)
    await page.waitForTimeout(330)
    await pose('pinch')
    await expect(mass).not.toHaveAttribute('hidden')
    await expect(mass).toContainText('Mass')
    await page.evaluate(v=>document.body.dataset.x=String(v+30),x)
    await page.waitForTimeout(100)
    await pose('open')
    await expect(planets).toHaveCount(4+i)
  }
  await pose('pinch')
  await expect(page.locator('canvas')).toHaveAttribute('data-edit','held')
  await pose('lost')
  await expect(page.locator('canvas')).not.toHaveAttribute('data-edit')
  await expect(mass).toHaveAttribute('hidden')
  await expect(planets).toHaveCount(6)
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('body')).toHaveAttribute('data-stopped','true')
})
