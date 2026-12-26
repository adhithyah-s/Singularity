// Read immediately after the final pass so a paused scene exports correctly
// without preserveDrawingBuffer. The DOM, hand video and pointer never enter it.
export function snapshots(canvas:HTMLCanvasElement,request:()=>void,signal:AbortSignal){
  const button=document.querySelector<HTMLButtonElement>('#snapshot')!
  const result=document.querySelector<HTMLElement>('#saved')!
  let pending=false,timer=0
  button.addEventListener('click',()=>{
    pending=true
    button.disabled=true
    request()
  },{signal})
  signal.addEventListener('abort',()=>{
    clearTimeout(timer)
    button.disabled=false
    result.hidden=true
  })
  return ()=>{
    if(!pending)return
    pending=false
    const filename='Singularity-'+canvas.dataset.view+'-'+Date.now()+'.png'
    canvas.toBlob(blob=>{
      if(signal.aborted)return
      button.disabled=false
      if(blob){
        const url=URL.createObjectURL(blob)
        const a=document.createElement('a')
        a.href=url
        a.download=filename
        a.click()
        window.setTimeout(()=>URL.revokeObjectURL(url),10000)
      }
      result.textContent=blob?'PNG captured':'Capture failed. Try again.'
      result.hidden=false
      clearTimeout(timer)
      timer=window.setTimeout(()=>result.hidden=true,1800)
    },'image/png')
  }
}
