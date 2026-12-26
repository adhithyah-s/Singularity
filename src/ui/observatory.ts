import type { SceneId } from '../simulation/scenes'

export function observatory(signal:AbortSignal, scene:()=>SceneId, skySeed:()=>number){
  const opts={signal}
  const body=document.body
  let timer=0
  function wake(event?:Event){
    clearTimeout(timer)
    body.classList.remove('idle')
    if(event?.type==='keydown'||event?.type==='focusin')return
    timer=window.setTimeout(()=>{
      if(!document.querySelector('dialog[open],:focus-visible'))body.classList.add('idle')
    },3000)
  }
  // A first tap on a faded control should reveal it, never grant a camera
  // request, reset the universe or switch scenes.
  let waking=false
  document.addEventListener('pointerdown',event=>{
    waking=false
    if(!body.classList.contains('idle'))return
    const target=event.target as Element
    const region=target.closest('#observatory,header,#paths,#tools,#camera,#planets')
    if(region&&getComputedStyle(region).opacity==='0'){
      waking=true
      event.preventDefault()
    }
  },{signal,capture:true})
  document.addEventListener('click',event=>{
    if(!waking||!event.detail)return
    waking=false
    event.preventDefault()
    event.stopImmediatePropagation()
  },{signal,capture:true})
  for(const event of ['pointermove','pointerdown','pointerup','wheel','keydown','focusin','visibilitychange']){
    document.addEventListener(event,wake,{signal,passive:true})
  }
  document.addEventListener('close',wake,{signal,capture:true})
  wake()

  const message=document.querySelector<HTMLOutputElement>('#sceneCopied')!
  const fallback=document.querySelector<HTMLDialogElement>('#sceneLink')!
  let notice=0
  document.getElementById('shareScene')!.addEventListener('click',async()=>{
    const url=new URL(location.pathname,location.origin)
    url.searchParams.set('scene',scene())
    url.searchParams.set('sky',String(skySeed()))
    const seed=new URLSearchParams(location.search).get('seed')
    if(seed)url.searchParams.set('seed',seed)
    if(scene()==='first-light'&&document.querySelector('canvas')!.dataset.view==='system'){
      url.searchParams.set('view','system')
    }
    try{
      await navigator.clipboard.writeText(url.href)
      if(signal.aborted)return
      message.textContent='Scene link copied'
      message.hidden=false
      clearTimeout(notice)
      notice=window.setTimeout(()=>message.hidden=true,2200)
    }catch{
      if(signal.aborted)return
      const link=fallback.querySelector('input')!
      link.value=url.href
      fallback.showModal()
      link.select()
    }
  },opts)
  signal.addEventListener('abort',()=>{
    clearTimeout(timer)
    clearTimeout(notice)
    fallback.close()
    body.classList.remove('idle')
  })
}
