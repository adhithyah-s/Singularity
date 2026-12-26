import { autosave } from './autosave'
import { maxBytes,recording,type Recording } from '../core/replay'
import type { Simulation } from '../core/simulation'
import type { SceneId } from '../simulation/scenes'

export type RecordingSource='file'|'link'|'autosave'

export function recordings(sim:Simulation,scene:()=>SceneId,load:(tape:Recording,source:RecordingSource)=>void,request:()=>void,signal:AbortSignal){
  const panel=document.querySelector<HTMLDialogElement>('#library')!
  const input=document.querySelector<HTMLInputElement>('#replayFile')!
  const status=document.querySelector<HTMLElement>('#fileStatus')!
  const link=document.querySelector<HTMLInputElement>('#shareUrl')!
  const bar=document.querySelector<HTMLElement>('#playback')!
  const progress=bar.querySelector('progress')!
  const opts={signal}
  let worker:Worker|undefined,timeout=0,generation=0
  function cancel(){
    generation++
    worker?.terminate()
    worker=undefined
    window.clearTimeout(timeout)
    input.value=''
    link.hidden=true
    link.value=''
    status.textContent=''
  }
  signal.addEventListener('abort',cancel)
  panel.addEventListener('close',cancel,opts)
  document.querySelector('#saveRun')!.addEventListener('click',()=>{
    cancel()
    try{
      const run=recording(sim,scene(),sim.skySeed)
      const file=new Blob([JSON.stringify(run)],{type:'application/json'})
      if(file.size>maxBytes)throw Error('Replay exceeds the 4 MiB file limit.')
      const url=URL.createObjectURL(file)
      const a=document.createElement('a')
      a.download='Singularity-'+run.scene+'-'+run.snapshot.tick+'.json'
      a.href=url
      a.click()
      window.setTimeout(()=>URL.revokeObjectURL(url),10000)
      status.textContent='Saved '+run.commands.length+' actions and '+run.events.length+' contacts.'
    }catch(e){status.textContent=e instanceof Error?e.message:'Could not save this run.'}
  },opts)
  document.querySelector('#loadRun')!.addEventListener('click',()=>input.click(),opts)
  // URL fragments stay in the browser. Use the same validated simulation data
  // as the JSON export, with a smaller transport limit for messaging clients.
  const maxLink=32000
  document.querySelector('#shareRun')!.addEventListener('click',async()=>{
    cancel()
    const id=generation
    try{
      const text=JSON.stringify(recording(sim,scene(),sim.skySeed))
      if(text.length>maxBytes)throw Error('This run is too large to share.')
      const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
      const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
      if(id!==generation)return
      if(bytes.length>maxLink*.75)throw Error('Link too long. Use Save this universe to share a file.')
      const url=new URL(location.pathname,location.origin)
      url.searchParams.set('scene',scene())
      url.hash='run='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_')
      link.value=url.href
      link.hidden=false
      try{
        await navigator.clipboard.writeText(link.value)
        if(id===generation)status.textContent='Link copied. It opens at this moment in the simulation.'
      }catch{
        if(id!==generation)return
        link.select()
        status.textContent='Copy the selected link to share your system.'
      }
    }catch(error){
      if(id===generation)status.textContent=error instanceof Error?error.message:'Use Save this universe to share this system.'
    }
  },opts)
  const saveChanges=autosave(sim,scene,text=>void verify(text,'autosave'),signal)
  async function verify(file:File|string,source:RecordingSource='file'){
    cancel()
    const id=generation
    function fail(){
      if(id!==generation)return
      cancel()
      status.textContent='Could not verify this replay. Your scene is unchanged.'
    }
    const shared=source==='link'
    if(typeof file==='string'?file.length>(shared?maxLink:maxBytes):file.size>maxBytes){fail();return}
    status.textContent='Verifying the simulation…'
    try{
      const text=typeof file==='string'?(shared?{fragment:file}:file):await file.text()
      if(id!==generation||!panel.open)return
      worker=new Worker(new URL('../replay.worker.ts',import.meta.url),{type:'module'})
      worker.onerror=fail
      worker.onmessage=({data}:{data:Recording|null})=>{
        if(id!==generation||!panel.open)return
        if(!data){fail();return}
        cancel()
        progress.max=Math.max(1,data.snapshot.tick)
        load(data,source)
      }
      timeout=window.setTimeout(fail,30000)
      worker.postMessage(text)
    }catch{fail()}
  }
  input.addEventListener('change',()=>{
    const file=input.files?.[0]
    if(file)void verify(file)
  },opts)
  if(location.hash.startsWith('#run=')){
    const fragment=location.hash.slice(5)
    queueMicrotask(()=>{
      if(signal.aborted)return
      document.getElementById('settings')!.click()
      document.getElementById('showFiles')!.click()
      void verify(fragment,'link')
    })
  }
  function stop(){
    if(!sim.replaying)return
    sim.stopReplay()
    request()
  }
  bar.querySelector('button')!.addEventListener('click',stop,opts)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector('dialog[open]'))stop()
  },opts)
  return (demo:boolean,loaded=false)=>{
    saveChanges(demo,loaded)
    bar.hidden=!sim.replaying
    if(sim.replaying)progress.value=sim.tick
  }
}
