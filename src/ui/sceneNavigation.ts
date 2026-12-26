import type { Simulation } from '../core/simulation'
import type { Recording } from '../core/replay'
import type { SceneId } from '../simulation/scenes'
import { hasEdits } from './autosave'

export function sceneNavigation(sim:Simulation,signal:AbortSignal,redraw:()=>void){
  const confirm=document.querySelector<HTMLDialogElement>('#replaceSystem')!
  function replaceSystem(proceed:()=>void){
    if(!hasEdits(sim)){proceed();return}
    confirm.returnValue='keep'
    confirm.addEventListener('close',()=>{if(confirm.returnValue==='replace')proceed()},{signal,once:true})
    confirm.showModal()
  }

  let pending:ViewTransition|undefined
  function finishTransition(){
    pending?.skipTransition()
    pending=undefined
  }
  function transitionTo(change:()=>void){
    finishTransition()
    if(!document.startViewTransition){change();return}
    const next=pending=document.startViewTransition(()=>{
      if(next!==pending)return
      pending=undefined
      change()
      // The browser may pause animation callbacks during the snapshot.
      redraw()
    })
  }
  signal.addEventListener('abort',()=>{finishTransition();confirm.close()})
  return {replaceSystem,transitionTo,finishTransition}
}

export function updateSceneUrl(id:SceneId,skySeed:number,tape?:Recording,shared=false){
  const url=new URL(location.href)
  if(!shared)url.hash=''
  url.searchParams.set('scene',id)
  url.searchParams.delete('view')
  // Retain the opening pattern on reload, even for an unseeded session.
  if(tape||!url.searchParams.has('seed'))url.searchParams.set('sky',String(skySeed))
  if(tape){
    url.searchParams.set('seed',String(tape.seed))
    url.searchParams.set('view','system')
  }
  history.replaceState(null,'',url)
}
