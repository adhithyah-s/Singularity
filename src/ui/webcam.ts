import type { Sample } from './tracking'

export function webcam(frame:(sample:Sample)=>void,reset:()=>void){
  const button=document.querySelector<HTMLButtonElement>('#hands')!
  const panel=document.querySelector<HTMLElement>('#tracking')!
  const metrics=document.querySelector('canvas')!.dataset
  const video=panel.querySelector('video')!
  const status=panel.querySelector<HTMLElement>('#handStatus')!
  const preview=panel.querySelector<HTMLButtonElement>('#previewHands')!
  const resume=panel.querySelector<HTMLButtonElement>('#resumeHands')!
  const off=panel.querySelector<HTMLButtonElement>('#stopHands')!
  const calibrate=panel.querySelector<HTMLButtonElement>('#calibrate')!
  const abort=new AbortController()
  const opts={signal:abort.signal}
  let generation=0,active=false,callback=0,timer=0
  let stream:MediaStream|undefined,worker:Worker|undefined
  function stop(message=''){
    delete metrics.inference
    delete metrics.response
    delete metrics.sampleTime
    delete metrics.tracked
    delete metrics.stale
    generation++
    active=false
    clearTimeout(timer)
    if(callback) video.cancelVideoFrameCallback(callback)
    callback=0
    worker?.terminate()
    worker=undefined
    stream?.getTracks().forEach(t=>t.stop())
    stream=undefined
    video.pause()
    video.srcObject=null
    video.hidden=true
    preview.setAttribute('aria-pressed','false')
    resume.hidden=true
    panel.hidden=!message
    preview.hidden=calibrate.hidden=!!message
    off.textContent=message?'Dismiss':'Camera off'
    status.textContent=message
    button.setAttribute('aria-pressed','false')
    button.title=message?'Retry hands':'Enable hands'
    button.setAttribute('aria-label',button.title)
    button.querySelector('span')!.textContent=message?'Retry hands':'Use my hands'
    reset()
  }
  async function start(){
    const id=++generation
    active=true
    resume.hidden=true
    panel.hidden=preview.hidden=calibrate.hidden=false
    off.textContent='Camera off'
    button.setAttribute('aria-pressed','true')
    button.title='Disable hands'
    button.setAttribute('aria-label',button.title)
    button.querySelector('span')!.textContent='Hands on'
    status.textContent='Waiting for camera permission'
    const fail=()=>{if(id===generation) stop('Tracking interrupted. Retry hands or use the mouse.')}
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        width:{ideal:640},height:{ideal:480},frameRate:{ideal:30},facingMode:'user'
      }})
      if(id!==generation){media.getTracks().forEach(t=>t.stop());return}
      stream=media
      media.getVideoTracks()[0].onended=fail
      video.srcObject=media
      status.textContent='Camera on · Loading hand tracking. The first load can take up to 45 seconds.'
      // Cold WASM compilation can take longer than a live frame timeout on
      // a busy laptop. Camera off and visibility loss still cancel immediately.
      timer=window.setTimeout(fail,45000)
      await video.play()
      if(id!==generation)return
      const detector=worker=new Worker(new URL('../vision.worker.ts',import.meta.url),{type:'module'})
      let busy=false,last=-1
      const next:VideoFrameRequestCallback=async now=>{
        if(id!==generation)return
        callback=video.requestVideoFrameCallback(next)
        if(busy||(last>=0&&now-last<30))return
        busy=true
        last=now
        try{
          const bitmap=await createImageBitmap(video)
          if(id!==generation){bitmap.close();return}
          try{detector.postMessage({frame:bitmap,time:now},[bitmap])}
          catch(error){bitmap.close();throw error}
        }catch{fail()}
      }
      detector.onerror=fail
      detector.onmessage=({data})=>{
        if(id!==generation)return
        if(data.error){fail();return}
        clearTimeout(timer)
        timer=window.setTimeout(fail,5000)
        if(data.ok){
          status.textContent='Camera on · Show an open hand'
          callback=video.requestVideoFrameCallback(next)
        }else{
          busy=false
          const elapsed=performance.now()-data.time
          if(Number.isFinite(data.inference))metrics.inference=data.inference.toFixed(1)
          // Slow results count toward detector load, never toward usable gestures.
          metrics.stale=String(elapsed>=200)
          metrics.tracked=String(elapsed<200?data.hands.length:0)
          if(elapsed<200){
            metrics.sampleTime=String(data.time)
            frame(data)
          }
        }
      }
    }catch(e){
      if(id===generation)stop(e instanceof Error&&e.name==='NotAllowedError'
        ?'Camera blocked. Allow access in site settings or use the mouse.'
        :'Camera unavailable. Check the device and retry.')
    }
  }
  button.onclick=()=>active?stop():void start()
  off.onclick=()=>stop()
  preview.onclick=()=>{
    video.hidden=!video.hidden
    preview.setAttribute('aria-pressed',String(!video.hidden))
  }
  function pause(){
    if(!active)return
    stop('Camera paused. Tap Resume camera to continue.')
    resume.hidden=false
    button.title='Resume camera'
    button.setAttribute('aria-label',button.title)
    button.querySelector('span')!.textContent='Resume camera'
  }
  resume.addEventListener('click',()=>button.click(),opts)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},opts)
  window.addEventListener('pagehide',pause,opts)
  return {status,calibrate,stop,dispose(){abort.abort();stop();button.onclick=off.onclick=preview.onclick=calibrate.onclick=null}}
}
