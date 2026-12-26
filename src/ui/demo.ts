import type { Simulation } from '../core/simulation'
import type { Pose } from '../render/camera'
import type { PlanetEditor } from '../render/editor'
import type { HoleCharge } from '../render/holeCharge'
import { newPlanet } from '../simulation/placement'
import type { Expansion } from './expansion'

const captions:[number,string,string][]=[
  [0,'First Light','Watch the starlight break over the ice.'],
  [6.5,'Find your orbit','Right-drag to look around. Scroll to zoom.'],
  [12,'Choose a birthplace','Aim in open space, away from the star.'],
  [17,'Form a planet','Pinch or hold the mouse button to gather dust.'],
  [20.5,'Launch','Sweep and release. The dotted line predicts the next four seconds.'],
  [24,'Ride along','Select a name to follow a planet. Press Home to pull back.'],
  [32,'Stretch the orbits','Spread two palms or hold Shift and scroll.'],
  [37,'Bring them closer','Bring your palms together to compress the system.'],
  [42,'Open a black hole','Hold a fist or press and hold B over empty space.'],
  [45,'Free fall','Watch the paths bend as the star falls inward.'],
  [51,'Cross the horizon','At quarter speed, follow the planet as it stretches into a stream.'],
  [56,'Afterglow','The disk cools as the last ripples fade. Press R to reset.']
]
function ease(t:number){
  const u=Math.max(0,Math.min(1,t))
  return u*u*(3-2*u)
}

type Director={
  confirmStart:(start:()=>void)=>void
  begin:()=>void
  system:()=>void
  follow:(id:number)=>void
  exit:(finished:boolean)=>void
}

// Advance on visible animation frames. All interaction goes through the live
// editor, charge, expansion and simulation commands, never a second physics loop.
export function guidedDemo(canvas:HTMLCanvasElement,sim:Simulation,editor:PlanetEditor,
  charge:HoleCharge,scale:Expansion,director:Director,signal:AbortSignal){
  const button=document.querySelector<HTMLButtonElement>('#demo')!
  const panel=document.querySelector<HTMLElement>('#tour')!
  const title=panel.querySelector('strong')!,text=panel.querySelector('span')!
  const progress=panel.querySelector('i')!
  let active=false,last=0,seconds=0,chapter=-1
  let world=-1,wasAssisted=true
  function display(){
    document.body.classList.toggle('touring',active)
    panel.hidden=!active
    button.querySelector('span')!.textContent=active?'Stop demo':'Play demo'
    button.setAttribute('aria-pressed',String(active))
    button.title=active?'End the tour (Esc)':'Play a one-minute demo from First Light with the webcam off'
  }
  function stop(finished=false){
    if(!active)return
    active=false
    scale.end(true)
    charge.cancel()
    editor.cancel()
    if(wasAssisted!==editor.assisted)editor.toggleAssist()
    canvas.style.removeProperty('opacity')
    display()
    director.exit(finished)
  }
  function start(){
    director.begin()
    wasAssisted=editor.assisted
    if(!wasAssisted)editor.toggleAssist()
    active=true
    last=seconds=0
    world=chapter=-1
    display()
  }
  button.addEventListener('click',()=>{
    if(active)stop()
    else director.confirmStart(start)
  },{signal})

  function update(now:number){
    if(!active)return
    const before=seconds
    if(last)seconds+=Math.max(0,Math.min(100,now-last))*.001
    last=now
    const t=seconds
    if(t>=60){stop(true);return}
    const crossed=(s:number)=>before<s&&t>=s
    if(chapter+1<captions.length&&t>=captions[chapter+1][0]){
      const [,heading,instruction]=captions[++chapter]
      title.textContent=heading
      text.textContent=instruction
    }
    progress.style.transform='scaleX('+t/60+')'
    if(!editor.reduced.matches&&t>6&&before<7){
      canvas.style.opacity=String(ease(Math.abs(t-6.5)*2))
    }
    if(crossed(6.5))director.system()
    const w=canvas.clientWidth,h=canvas.clientHeight,u=Math.min(w,h)
    if(t>=17.5&&before<22){
      const aim={pointerId:-3,pointerType:'mouse',timeStamp:now,
        clientX:w*.5+u*(-.31+.125*ease((t-20.5)/1.65)),clientY:h*.5-u*.193}
      if(crossed(17.5)){
        world=sim.nextId
        editor.begin(aim)
      }
      if(crossed(22))editor.end(aim)
      else editor.move(aim)
    }
    if(crossed(23.6))director.follow(world)
    if(crossed(29.5))director.follow(-1)
    if(t>=32&&t<41){
      const factor=1+.31*(ease((t-32)/4.5)-ease((t-36.5)/4.5))
      const half=.14*factor
      scale.palms({a:{x:.5-half,y:.5},b:{x:.5+half,y:.5},progress:ease((t-32)/.3),factor})
    }
    if(crossed(41))scale.end(true)
    if(crossed(42.7)){
      for(const side of [-1,1]){
        charge.begin('key',w*.5+u*.276*side,h*.5-u*.127,now)
        if(charge.active)break
      }
    }
    if(crossed(43.6))sim.enqueue({type:'speed',step:-1})
    if(crossed(45.5)){
      const hole=sim.bodies.find(b=>b.hole)
      if(hole)director.follow(hole.id)
    }
    if(crossed(51))sim.enqueue({type:'speed',step:-1})
    if(crossed(52)){
      const hole=sim.bodies.find(b=>b.hole)
      if(!hole)return
      // A real inbound throw in the moving hole's frame. The simulation
      // handles tidal deformation, trajectory, contact and disk heating.
      const [x,y,z]=hole.position,r=hole.radius
      const [vx,vy,vz]=hole.velocity
      const body=newPlanet(hole,sim.nextId,[x+3.95*r,y+.82*r,z+1.45*r],390)
      body.velocity=[vx-2,vy+.55,vz-1.4]
      sim.enqueue({type:'create',body})
    }
  }
  return {get active(){return active},stop,update,
    suspend(){last=0},
    frame(pose:Pose){
      if(!active||seconds<6.5||editor.reduced.matches)return
      const t=seconds
      pose.yaw=.45*ease((t-6.5)/10)+.64*ease((t-22)/10)-1.09*ease((t-32)/10)
      pose.pitch=.19*ease((t-6.5)/10)-.19*ease((t-22)/9)+.075*ease((t-46)/5)
      pose.zoom=1-.18*(ease((t-32)/4.5)-ease((t-36.5)/4.5))
    }
  }
}
