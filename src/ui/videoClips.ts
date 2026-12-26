type SoundTap={track:MediaStreamTrack,dispose:()=>void}

export function videoClips(canvas:HTMLCanvasElement,mix:()=>SoundTap|undefined,draw:()=>void,signal:AbortSignal){
  const button=document.querySelector<HTMLButtonElement>('#record')!
  const stopButton=document.querySelector<HTMLButtonElement>('#recording')!
  const time=stopButton.querySelector('span')!
  const panel=document.querySelector<HTMLDialogElement>('#library')!
  const hint=document.querySelector<HTMLElement>('#clipHint')!
  const status=document.querySelector<HTMLElement>('#clipStatus')!
  const last=document.querySelector<HTMLElement>('#lastClip')!
  const download=document.querySelector<HTMLAnchorElement>('#downloadClip')!
  const opts={signal}
  let finish:(()=>void)|undefined,timer=0
  const supported=typeof canvas.captureStream==='function'&&typeof MediaRecorder!=='undefined'&&
    typeof MediaRecorder.isTypeSupported==='function'
  const types=['video/webm;codecs=vp8,opus','video/webm','video/mp4']
  const type=supported&&types.find(t=>MediaRecorder.isTypeSupported(t))
  const help='V starts a 2 min clip. Turn sound on first to include it. No webcam or microphone.'
  const fallback='Video unavailable in this browser. Press P to save a PNG.'
  button.hidden=!type
  hint.textContent=type?help:fallback
  function forget(){
    if(download.hasAttribute('href'))URL.revokeObjectURL(download.href)
    download.removeAttribute('href')
    last.hidden=true
  }
  document.querySelector('#forgetClip')!.addEventListener('click',forget,opts)
  function notify(text:string){
    status.textContent=text
    status.hidden=false
    clearTimeout(timer)
    timer=window.setTimeout(()=>status.hidden=true,3200)
  }
  function toggle(){
    if(!type){notify(fallback);return}
    if(button.disabled)return
    panel.close()
    if(finish){finish();return}
    if(document.hidden||canvas.dataset.ready!=='true')return
    let stream:MediaStream|undefined,tap:SoundTap|undefined,interval=0,watchdog=0,closed=false
    const chunks:Blob[]=[]
    function cleanup(){
      if(closed)return
      closed=true
      clearTimeout(watchdog)
      clearInterval(interval)
      stream?.getVideoTracks().forEach(t=>t.stop())
      tap?.dispose()
      stopButton.hidden=true
      button.textContent='Record video'
      button.disabled=false
      hint.textContent=help
      finish=undefined
    }
    try{
      // Only WebGL pixels and, if enabled, the sound engine's output.
      stream=canvas.captureStream(30)
      tap=mix()
      if(tap)stream.addTrack(tap.track)
      const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:8000000})
      let failed=false
      const start=performance.now()
      finish=()=>{
        if(closed||button.disabled)return
        button.disabled=true
        button.textContent='Saving…'
        stopButton.hidden=true
        clearInterval(interval)
        // If the encoder stalls while flushing a clip, release its tracks
        // and restore the UI. Never export an incomplete stream as a success.
        watchdog=window.setTimeout(()=>{
          cleanup()
          if(!signal.aborted)notify('Video could not finish. Try a shorter clip.')
        },15000)
        if(recorder.state!=='inactive')recorder.stop()
      }
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=()=>{failed=true;finish?.()}
      recorder.onstop=()=>{
        if(closed)return
        cleanup()
        if(signal.aborted)return
        if(failed||!chunks.length){notify('Recording failed. Press P for a PNG.');return}
        const blob=new Blob(chunks,{type:recorder.mimeType||type})
        // Browsers can suppress an automatic download, particularly when a
        // tab becomes hidden. Keep one playable blob until replaced/dismissed.
        forget()
        download.href=URL.createObjectURL(blob)
        download.download='Singularity-'+Date.now()+(blob.type.startsWith('video/mp4')?'.mp4':'.webm')
        last.hidden=false
        download.click()
        notify('Video ready · Also available in Scenes')
      }
      recorder.start(1000)
      status.hidden=true
      stopButton.hidden=false
      button.textContent='Stop video'
      time.textContent='0:00'
      hint.textContent=tap?'Recording with sound':'Recording silently'
      stopButton.title=hint.textContent+' · Stop and save (V)'
      draw()
      interval=window.setInterval(()=>{
        const seconds=Math.floor((performance.now()-start)/1000)
        if(seconds>=120){finish?.();return}
        const stamp=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
        if(time.textContent!==stamp){
          time.textContent=stamp
          draw() // A paused simulation still needs occasional video frames.
        }
      },250)
    }catch{
      cleanup()
      notify('Could not start video. Press P for a PNG.')
    }
  }
  button.addEventListener('click',toggle,opts)
  stopButton.addEventListener('click',toggle,opts)
  const stop=()=>finish?.()
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},opts)
  window.addEventListener('pagehide',stop,opts)
  canvas.addEventListener('webglcontextlost',stop,opts)
  signal.addEventListener('abort',()=>{clearTimeout(timer);stop();forget()})
  return toggle
}
