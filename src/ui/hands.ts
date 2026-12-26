import { webcam } from './webcam'
import { Tracker } from './tracking'
import type { PlanetEditor } from '../render/editor'
import type { HoleCharge } from '../render/holeCharge'
import type { Expansion } from './expansion'

export function connectHands(editor:PlanetEditor,charge:HoleCharge,scale:Expansion,enabled:()=>boolean,draw:()=>void,
  canHold:(index:number)=>boolean,released:(index:number)=>void){
  const tracker=new Tracker()
  const reach=document.querySelector<HTMLInputElement>('#reach')!
  const cursor=document.querySelector<HTMLElement>('#handCursor')!
  const signal=document.querySelector<HTMLMeterElement>('#handSignal')!
  const aim=(value:number)=>reach.checked?Math.max(0,Math.min(1,(value-.5)*1.6+.5)):value
  const recent:number[]=[]
  const handId=-2
  let last=0,timer=0,period=40
  function reset(){
    clearTimeout(timer)
    last=0
    period=40
    tracker.reset()
    recent.length=0
    signal.value=0
    cursor.hidden=true
    if(scale.owner==='hands')scale.end(true)
    if(charge.owner==='hand')charge.cancel()
    if(editor.pointer===handId){editor.cancel();draw()}
  }
  function status(text:string){
    if(camera.status.textContent!==text)camera.status.textContent=text
  }
  const camera=webcam(sample=>{
    if(!enabled()||(editor.active&&editor.pointer!==handId)){
      reset()
      status('Camera on · Hands paused')
      return
    }
    // Sample time and delivery time can diverge during detector stalls.
    // Cancel a stale hold before a returning hand gets a chance to move it.
    if(last&&sample.time-last>200)reset()
    const p=tracker.read(sample)
    if(!p?.spread&&scale.owner==='hands')scale.end()
    if(!p?.fist&&charge.owner==='hand')charge.cancel()
    recent.push(p?1:0)
    if(recent.length>12)recent.shift()
    signal.value=recent.reduce((sum,n)=>sum+n,0)/recent.length
    if(!p){
      if(editor.pointer===handId)editor.handFrozen=true
      status(sample.dim?'Low light · Show an open hand facing a light':
        'Show an open hand · Center it in the frame')
      return
    }
    if(editor.pointer===handId&&editor.handFrozen)editor.resumeHand(sample.time-last)
    if(last)period+=.3*(sample.time-last-period)
    last=sample.time
    clearTimeout(timer)
    timer=window.setTimeout(()=>{
      reset()
      status('Camera on · Show an open hand')
    },200)
    const e={pointerId:handId,pointerType:'hand',timeStamp:p.time,
      clientX:aim(p.x)*innerWidth,clientY:aim(p.y)*innerHeight}
    cursor.hidden=!!p.fist||!!p.spread||!!p.blocked
    if(p.blocked){status('Open your hand to rearm');return}
    if(p.spread){
      scale.palms(p.spread)
      status(p.spread.progress<1?'Two open palms':'Spread or compress · Lower to finish')
      return
    }
    if(p.fist){
      if(p.fist==='begin')charge.begin('hand',e.clientX,e.clientY,p.time)
      if(charge.owner==='hand')charge.update(p.time,true)
      status(charge.owner==='hand'?'Hold fist · Open to cancel':'Open your hand to rearm')
      draw()
      return
    }
    cursor.style.setProperty('--hand-step',Math.round(Math.min(70,Math.max(18,period*.85)))+'ms')
    cursor.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)'
    cursor.classList.toggle('closed',tracker.closed)
    const target=!editor.active&&canHold(editor.hit(e))
    cursor.classList.toggle('target',target)
    status(tracker.calibrating?'Open, pinch, then open again':tracker.closed?(editor.grabbed>=0?'Grabbing · Open to release':'Growing · Open to release'):
      target?'Pinch to grab':'Pinch to create · Fist for black hole')
    if(p.action==='start')editor.begin(e)
    else if(editor.pointer===handId){
      if(p.action==='end')released(editor.end(e))
      else if(!p.releasePending)editor.move(e)
    }else return
    draw()
  },reset)
  camera.calibrate.onclick=()=>{reset();tracker.calibrate();status('Open, pinch, then open again')}
  return {reset,stop:camera.stop,dispose:camera.dispose}
}
