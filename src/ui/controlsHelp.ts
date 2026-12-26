export function controlsHelp(guide:HTMLDialogElement,signal:AbortSignal){
  const tabs=Array.from(guide.querySelectorAll<HTMLButtonElement>('[role=tab]'))
  function select(active:HTMLButtonElement){
    for(const tab of tabs){
      tab.tabIndex=tab===active?0:-1
      tab.setAttribute('aria-selected',String(tab===active))
      document.getElementById(tab.getAttribute('aria-controls')!)!.hidden=tab!==active
    }
    guide.scrollTop=0
  }
  if(matchMedia('(pointer:coarse)').matches)select(tabs[1])
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>select(tab),{signal})
    tab.addEventListener('keydown',event=>{
      const keys:Record<string,number>={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}
      if(!Object.hasOwn(keys,event.key))return
      event.preventDefault()
      const next=tabs[(keys[event.key]+tabs.length)%tabs.length]
      select(next)
      next.focus()
    },{signal})
  })
}

export function motionPreference(signal:AbortSignal){
  const setting=document.querySelector<HTMLSelectElement>('#motionSetting')!
  const device=matchMedia('(prefers-reduced-motion: reduce)')
  try{setting.value=localStorage.getItem('singularity.motion')??'auto'}catch{}
  if(!setting.value)setting.value='auto'
  const changes=new EventTarget()
  function reduced(){return setting.value==='reduce'||(setting.value==='auto'&&device.matches)}
  let value=reduced()
  function refresh(){
    document.body.classList.toggle('reduced',reduced())
    if(value===reduced())return
    value=reduced()
    changes.dispatchEvent(new Event('change'))
  }
  refresh()
  device.addEventListener('change',refresh,{signal})
  setting.addEventListener('change',()=>{
    try{localStorage.setItem('singularity.motion',setting.value)}catch{}
    refresh()
  },{signal})
  return {get matches(){return value},addEventListener:changes.addEventListener.bind(changes)}
}
