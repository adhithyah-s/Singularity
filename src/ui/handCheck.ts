import type { Simulation } from '../core/simulation'
import type { PlanetEditor } from '../render/editor'

type Phase='find'|'steady'|'motion'|'calibrate'|'pair'|'throw'|'fist'|'casual'
const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
const percentile=(values:number[],q:number)=>{
  if(!values.length)return null
  values.sort((a,b)=>a-b)
  return +values[Math.floor((values.length-1)*q)].toFixed(1)
}
const delay=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms))

// Use visible hand time for each exercise. Background windows can deliver one
// callback per second. A returning frame must never credit that entire gap.
export class PracticeTimer {
  elapsed=0
  paused=false
  missing=0
  private previousVisible=false
  constructor(private last:number){}
  update(now:number,detected:boolean,sampleTime:number){
    const dt=Math.max(0,now-this.last)
    this.last=now
    const fresh=detected&&now-sampleTime<200
    if(fresh&&this.previousVisible&&dt<200)this.elapsed+=dt
    this.missing=fresh?0:this.missing+dt
    this.paused=this.missing>=450
    this.previousVisible=fresh
  }
}

// Isolated practice session. Only aggregate timings and outcomes are shown.
// No frames, landmarks or traces leave the page or go into storage.
export function handCheck(sky:HTMLCanvasElement,sim:Simulation,editor:PlanetEditor,signal:AbortSignal,requestDraw:()=>void){
  const box=document.createElement('section')
  box.id='handCheck'
  box.innerHTML=`<small>HAND CHECK</small>
    <h2 aria-live="polite"></h2><p></p><progress max="1" value="0" aria-label="Step progress"></progress>
    <div></div><button id="beginCheck" type="button">Start camera check</button>
    <button id="exitCheck" type="button">Back to system</button>`
  document.body.append(box)
  const title=box.querySelector('h2')!,hint=box.querySelector('p')!,note=box.querySelector('div')!
  const progress=box.querySelector('progress')!
  const begin=button('beginCheck'),exit=button('exitCheck'),hands=button('hands')
  const video=document.querySelector('#tracking video') as HTMLVideoElement
  const active=()=>hands.getAttribute('aria-pressed')==='true'
  const cursor=document.getElementById('handCursor')!
  let running=false,stopped=false
  function cue(heading:string,details:string,status=''){
    title.textContent=heading
    hint.textContent=details
    note.textContent=status
  }
  function stop(){
    stopped=true
    if(active())button('stopHands').click()
  }
  function quit(){
    if(running){stop();return}
    const url=new URL(location.href)
    url.searchParams.delete('check')
    history.replaceState(null,'',url)
    box.remove()
  }
  progress.hidden=true
  cue('Try your hands','Allow about 2½ minutes. Each trial resets this practice system. Face the light and keep your fingers in view.','Camera off · No microphone or recording')
  exit.onclick=quit
  window.addEventListener('keydown',e=>{if(running&&e.key==='Escape')stop()},{signal})
  signal.addEventListener('abort',()=>{stop();box.remove()})
  begin.onclick=async()=>{
    if(running)return
    running=true
    stopped=false
    begin.hidden=true
    delete box.dataset.report
    box.dataset.state='running'
    exit.textContent='End check'
    const inference:number[]=[],latency:number[]=[],intervals:number[]=[],jitter:number[]=[]
    let throws=0,throwTrials=0,fists=0,fistTrials=0,accidental=0,scaled=false,paired=0
    let samples=0,seen=0,drops=0,steady=0,steadySeen=0,visible=false,last=0,casualSeen=0,casualSamples=0
    let stable=0,stale=0
    let track:MediaStreamTrack|undefined
    let result='Check stopped',completed=false
    const check=()=>{
      if(stopped||!active()||document.hidden||signal.aborted)throw Error('Check stopped')
    }
    // Read signal changes only. The webcam worker remains the sole detector.
    const watch=new MutationObserver(records=>{
      for(const m of records){
        const d=sky.dataset
        if(m.attributeName==='data-response'&&d.response)latency.push(+d.response)
        if(m.attributeName!=='data-inference'||!d.inference)continue
        const now=performance.now()
        const gap=now-last
        if(last)intervals.push(gap)
        last=now
        samples++
        inference.push(+d.inference)
        const count=Number(d.tracked)
        if(d.stale==='true')stale++
        else if(sim.paused)requestDraw()
        // Require a continuous usable signal, even if the detector returns
        // occasional late frames or a different hand enters the frame.
        if(gap>200)stable=0
        stable=count===1&&!cursor.hidden&&!cursor.classList.contains('closed')?stable+1:0
        if(count)seen++
        if(count===2)paired++
        if(!count&&visible)drops++
        visible=!!count
        if(phase==='casual'){casualSamples++;if(count)casualSeen++}
        if(phase==='steady'){
          steady++
          if(count)steadySeen++
          if(count&&!cursor.hidden){
            const p=new DOMMatrixReadOnly(cursor.style.transform)
            if(previous)jitter.push(Math.hypot(p.m41-previous.x,p.m42-previous.y))
            previous={x:p.m41,y:p.m42}
          }else previous=undefined
        }
      }
    })
    let phase:Phase='find',previous:{x:number,y:number}|undefined
    async function step(id:Phase,ms:number,heading:string,details:string){
      check()
      phase=id
      const trial=id==='throw'||id==='fist'||id==='casual'
      if(trial){
        button('restart').click()
        await delay(200)
        check()
      }
      const baseline=editor.handThrows
      let command=sim.commands.length,created=0,holes=0,pinches=0,closed=false
      const start=performance.now()
      const timer=new PracticeTimer(start)
      cue(heading,details)
      progress.hidden=false
      progress.value=0
      while(timer.elapsed<ms){
        check()
        const now=performance.now()
        if(id==='find')timer.elapsed=now-start
        else timer.update(now,visible,last)
        if(timer.missing>=15000)throw Error('Tracking lost. Keep the window visible and try again.')
        const elapsed=timer.elapsed
        progress.value=Math.min(1,elapsed/ms)
        const next=!cursor.hidden&&cursor.classList.contains('closed')
        if(next&&!closed)pinches++
        closed=next
        while(command<sim.commands.length){
          const {action}=sim.commands[command++]
          if(action.type!=='create')continue
          if(action.body.hole)holes++
          else if(!action.body.star)created++
        }
        if(id==='pair'&&Math.abs(sim.scaleFactor-1)>.08)scaled=true
        const prompt=id==='throw'&&created?(editor.handThrows>baseline?'Planet launched':'Try a faster sweep next time'):id==='fist'&&holes?'Black hole formed':
          id==='pair'&&scaled?'Scale changed':visible?'Hand in view':'Show an open palm'
        const status=timer.paused?'Paused · Keep this window in front and show your palm':
          prompt+' · '+Math.max(0,Math.ceil((ms-elapsed)/1000))+' s'
        if(note.textContent!==status)note.textContent=status
        if(id==='find'&&stable>=5)break
        await delay(45)
      }
      if(id==='throw'){throwTrials++;if(pinches===1&&created===1&&editor.handThrows===baseline+1)throws++}
      if(id==='fist'){fistTrials++;if(holes===1)fists++}
      if(id==='casual')accidental=holes
      previous=undefined
    }
    const safety=window.setTimeout(stop,245000)
    try{
      cue('Allow your camera','Choose Allow this time in your browser. Hold an open palm toward the camera.','Waiting for permission')
      watch.observe(sky,{attributes:true,attributeFilter:['data-inference','data-response']})
      if(!active())hands.click()
      const started=performance.now()
      while(!samples){
        if(!active()||stopped)throw Error(document.getElementById('handStatus')!.textContent||'Check stopped')
        if(video.srcObject instanceof MediaStream){
          track=video.srcObject.getVideoTracks()[0]
          note.textContent='Camera on · Loading detector'
        }
        if(performance.now()-started>60000)throw Error('Camera did not start')
        await delay(120)
      }
      if(video.srcObject instanceof MediaStream)track=video.srcObject.getVideoTracks()[0]
      button('planetTool').click()
      stable=0
      await step('find',30000,'Show one open palm','Keep your whole hand in the frame. Spread your fingers slightly.')
      if(stable<5)throw Error(stale>samples/2?'Tracking too slow. Try Eco quality.':'No stable hand detected')
      await step('steady',5000,'Keep your palm still','Hold your thumb and index finger apart.')
      await step('motion',6000,'Trace a slow circle','Move your open hand smoothly and follow the cursor.')
      button('calibrate').click()
      await step('calibrate',5000,'Calibrate one pinch','Slowly touch your index finger to your thumb, then open again.')
      await step('pair',7500,'Show both palms','Hold steady, spread your hands apart, then bring them closer.')
      for(let i=1;i<=10;i++){
        await step('throw',3900,'Pinch and throw · '+i+' / 10','Start open over empty space. Pinch for half a second, sweep sideways and open.')
      }
      for(let i=1;i<=5;i++){
        await step('fist',3500,'Make a fist · '+i+' / 5','Show an open palm, close for a second over empty space, then open.')
      }
      await step('casual',60000,'Move your hands normally','Keep a hand in view. Avoid intentional pinches or fists.')
      completed=true
      result=throws>=9&&fists===5&&scaled&&accidental===0&&casualSeen?'Check complete':'Practice finished · Review gestures'
    }catch(error){
      result=error instanceof Error?error.message:'Check stopped'
    }finally{
      watch.disconnect()
      clearTimeout(safety)
      stop()
      running=false
      if(signal.aborted)return
      const off=!video.srcObject&&(!track||track.readyState==='ended')
      const report={completed,off,samples,seen,stale,paired,drops,steady,steadySeen,throws,throwTrials,fists,fistTrials,
        scaled,casualSeen,casualSamples,accidental:completed&&casualSeen?accidental:null,medianStepPx:percentile(jitter,.5),
        medianInterval:percentile(intervals,.5),p95Interval:percentile(intervals,.95),
        medianInference:percentile(inference,.5),medianResponse:percentile(latency,.5),p95Response:percentile(latency,.95)}
      const outcomes=[]
      if(throwTrials)outcomes.push('Throws '+throws+' / '+throwTrials)
      if(fistTrials)outcomes.push('Fists '+fists+' / '+fistTrials)
      if(paired)outcomes.push(scaled?'Two-hand scale detected':'Two hands seen')
      if(completed)outcomes.push(casualSeen?'Unintended holes '+accidental+' ('+Math.round(100*casualSeen/casualSamples)+'% hand visibility)':'No hand seen in the final minute')
      if(report.medianStepPx!=null)outcomes.push('Steady motion '+report.medianStepPx+' px')
      if(report.medianResponse!=null)outcomes.push('Median response '+report.medianResponse+' ms')
      if(stale)outcomes.push(stale+' late samples ignored')
      cue(result,outcomes.join(' · ')||'Keep your hand lit from the front and check camera access in the browser.',
        (off?'Camera off':'Check camera indicator')+' · '+seen+' detections in '+samples+' samples')
      progress.hidden=true
      begin.hidden=false
      begin.textContent='Try again'
      exit.textContent='Back to system'
      box.dataset.report=JSON.stringify(report)
      box.dataset.state='finished'
    }
  }
}
