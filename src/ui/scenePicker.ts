import type { Activity } from './activities'
import { scenes,sceneId,type SceneId } from '../simulation/scenes'

const facts:Record<SceneId,string>={
  'first-light':'The planet blocks the star’s disk. Light scattered by its atmosphere outlines the night side.',
  'twin-moons':'Each moon moves through its planet’s shadow. The closer moon completes an orbit sooner.',
  'comet-passage':'Gas swept away by the stellar wind makes the straight tail. Dust keeps some orbital motion and curves away.',
  'meteor-shower':'Fast grains compress and heat the air in front of them. Glowing gas marks their paths.',
  'polar-night':'Charged particles follow magnetic field lines toward the poles and excite gases high in the atmosphere.',
  'storm-eye':'A rotating storm wraps cloud bands around a quieter center. This scene includes lightning flashes.',
  'lava-world':'A cooling crust forms dark plates over molten rock. Bright seams reveal heat below the surface.',
  'lava-fountains':'Expanding gas drives lava upward. Gravity bends each droplet’s flight back toward the ground.',
  protostar:'As a cloud collapses, its rotation speeds up. Gas settles into a disk and spirals toward the young star.',
  'stellar-jets':'Magnetic fields help channel material away from a growing star along the disk’s rotation axis.',
  'neutron-binary':'Two dense stellar remnants orbit their shared center of mass. Their spinning beams sweep across space.',
  kilonova:'Two neutron stars lose orbital energy and merge. Radioactive decay in the ejected matter powers the glow. This scene flashes.',
  'binary-dawn':'The two stars exchange momentum as they fall together. Their merger produces a bright flash.',
  'planetary-nebula':'A dying star sheds its outer layers. Ultraviolet light from the hot core makes the expanding gas glow.',
  'white-dwarf':'The exposed core of a Sun-like star slowly cools. Its gravity can hold debris in a compact disk.',
  'event-horizon':'Gravity bends light around the black hole. A nearby planet feels a stronger pull on its near side and stretches.',
  galaxy:'Gravity pulls stars out of each disk into tidal tails. Some form a bridge between the galaxies.',
  sandbox:'Start with a star. A gentle release gives a new planet sideways speed so it can fall around the star.'
}

export function scenePicker(signal:AbortSignal,prepare:()=>void,choose:(id:SceneId,activity?:Activity)=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#scenes')!
  const panel=document.querySelector<HTMLDialogElement>('#library')!
  const name=document.querySelector<HTMLElement>('#sceneName')!
  const options=panel.querySelectorAll<HTMLButtonElement>('button[data-scene]')
  const filter=panel.querySelector<HTMLInputElement>('#sceneFilter')!
  const count=panel.querySelector<HTMLElement>('#sceneCount')!
  const hint=panel.querySelector<HTMLElement>('#sceneHint')!
  const warning=hint.textContent
  const catalog=panel.querySelector<HTMLElement>('#catalog')!
  const settings=panel.querySelector<HTMLElement>('#preferences')!
  const universes=panel.querySelector<HTMLElement>('#universes')!
  const fileButton=panel.querySelector<HTMLButtonElement>('#showFiles')!
  const heading=panel.querySelector<HTMLElement>('#libraryTitle')!
  const switcher=panel.querySelector<HTMLButtonElement>('#showQuality')!
  const groups=Array.from(panel.querySelectorAll<HTMLElement>('.sceneGroup'))
  const film=document.getElementById('film')!
  const strip=groups.map(group=>{
    const section=document.createElement('section')
    const label=group.querySelector('h3')!
    section.setAttribute('aria-label',label.textContent!)
    const heading=document.createElement('div')
    heading.append(label.cloneNode(true))
    section.append(heading)
    for(const original of group.querySelectorAll<HTMLButtonElement>('button[data-scene]')){
      const button=document.createElement('button')
      const id=sceneId(original.dataset.scene!)
      button.title=scenes[id].title+(original.querySelector('em')?' · Flashing light':'')
      button.setAttribute('aria-label',button.title)
      button.dataset.preview=id
      const caption=document.createElement('span')
      caption.textContent=scenes[id].title
      button.append(original.querySelector('img')!.cloneNode(true),caption)
      if(original.querySelector('em'))button.classList.add('flashes')
      button.addEventListener('click',()=>{prepare();choose(id)},{signal})
      section.append(button)
    }
    return section
  })
  film.replaceChildren(...strip)
  const back=document.querySelector<HTMLButtonElement>('#previousScenes')!
  const next=document.querySelector<HTMLButtonElement>('#nextScenes')!
  function boundaries(){
    back.disabled=film.scrollLeft<1
    next.disabled=film.scrollLeft+film.clientWidth>=film.scrollWidth-1
  }
  function showActive(){
    const item=film.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!item||!film.clientWidth)return
    const left=item.getBoundingClientRect().left-film.getBoundingClientRect().left
    film.scrollLeft+=left-(film.clientWidth-item.clientWidth)/2
    boundaries()
  }
  const size=new ResizeObserver(showActive)
  size.observe(film.parentElement!)
  signal.addEventListener('abort',()=>size.disconnect())
  film.addEventListener('scroll',boundaries,{signal,passive:true})
  for(const arrow of [back,next]){
    arrow.addEventListener('click',()=>{
      film.scrollBy({left:(arrow===back?-1:1)*film.clientWidth*.8,
        behavior:document.body.classList.contains('reduced')?'instant':'smooth'})
    },{signal})
  }
  film.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return
    event.preventDefault()
    event.stopPropagation()
    const buttons=Array.from(film.querySelectorAll('button'))
    const index=buttons.indexOf(event.target as HTMLButtonElement)
    buttons[index+(event.key==='ArrowLeft'?-1:1)]?.focus()
  },{signal})
  film.addEventListener('wheel',event=>{
    if(event.deltaY&&!event.ctrlKey){
      event.preventDefault()
      film.scrollLeft+=event.deltaY
    }
  },{signal,passive:false})
  const quality=panel.querySelector<HTMLSelectElement>('#quality')!
  const entries=Array.from(options,button=>({button,text:(button.dataset.scene+' '+button.closest('section')!.querySelector('h3')!.textContent+' '+button.textContent).toLowerCase()}))
  function search(){
    const words=filter.value.toLowerCase().trim().split(/\s+/)
    let matches=0
    for(const {button,text} of entries){
      button.hidden=!words.every(word=>text.includes(word))
      if(!button.hidden)matches++
    }
    for(const group of groups)group.hidden=!group.querySelector('[data-scene]:not([hidden])')
    panel.querySelector<HTMLElement>('#activities')!.hidden=!!filter.value.trim()
    count.textContent=matches+(matches===1?' scene':' scenes')
    hint.textContent=matches?warning:'No matches. Try a name or a shorter search.'
    panel.scrollTop=0
  }
  filter.addEventListener('input',search,{signal})
  panel.addEventListener('keydown',e=>{
    const visible=Array.from(options).filter(button=>!button.hidden)
    const index=visible.indexOf(e.target as HTMLButtonElement)
    if(e.target!==filter&&index<0)return
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const next=index+(e.key==='ArrowDown'?1:-1)
      if(next<0)filter.focus()
      else visible[next]?.focus()
    }else if(e.target===filter&&e.key==='Enter'&&visible.length===1&&!e.repeat){
      e.preventDefault()
      visible[0].click()
    }else if(e.key==='/'){
      e.preventDefault()
      filter.focus()
    }
  },{signal})
  function open(view:'explore'|'settings'|'files'){
    const preferences=view==='settings'
    const files=view==='files'
    if(!panel.open)prepare()
    filter.value=''
    search()
    catalog.hidden=preferences||files
    settings.hidden=!preferences
    universes.hidden=!files
    filter.parentElement!.hidden=catalog.hidden
    heading.textContent=preferences?'Settings':files?'Files':'Explore'
    switcher.textContent=preferences?'Explore':'Settings'
    fileButton.textContent=files?'Explore':'Files'
    panel.querySelector('form button:last-child')!.setAttribute('aria-label','Close '+view)
    panel.scrollTop=0
    if(!panel.open)panel.showModal()
    if(files){panel.querySelector<HTMLButtonElement>('#saveRun')!.focus({preventScroll:true});return}
    if(preferences){quality.focus({preventScroll:true});return}
    const active=panel.querySelector<HTMLButtonElement>('[data-scene][aria-pressed=true]')
    active?.focus({preventScroll:true})
    if(active&&active.offsetTop+active.offsetHeight>panel.clientHeight)active.scrollIntoView({block:'center'})
  }
  switcher.addEventListener('click',()=>open(settings.hidden?'settings':'explore'),{signal})
  fileButton.addEventListener('click',()=>open(universes.hidden?'files':'explore'),{signal})
  trigger.addEventListener('click',()=>open('explore'),{signal})
  document.querySelector('#settings')!.addEventListener('click',()=>open('settings'),{signal})
  const expand=document.querySelector<HTMLButtonElement>('#expandView')!
  expand.hidden=!document.fullscreenEnabled
  document.addEventListener('fullscreenchange',()=>{
    expand.textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen'
  },{signal})
  for(const [shortcut,target] of [['saveImage','snapshot'],['expandView','fullscreen']]){
    document.getElementById(shortcut)!.addEventListener('click',()=>{
      panel.close()
      document.getElementById(target)!.click()
    },{signal})
  }
  for(const activity of ['learn','challenge'] as const){
    document.getElementById(activity)!.addEventListener('click',()=>choose('sandbox',activity),{signal})
  }
  panel.addEventListener('click',e=>{if(e.target===panel)panel.close()},{signal})
  for(const button of options)button.addEventListener('click',()=>{
    choose(sceneId(button.dataset.scene??null))
  },{signal})
  signal.addEventListener('abort',()=>panel.close())
  return (id:SceneId)=>{
    document.body.dataset.scene=id
    const title=scenes[id].title
    name.textContent=title
    document.getElementById('synopsis')!.textContent=catalog.querySelector('button[data-scene="'+id+'"] small')!.textContent
    for(const item of film.querySelectorAll<HTMLButtonElement>('button')){
      const active=item.dataset.preview===id
      item.setAttribute('aria-pressed',String(active))
    }
    showActive()
    document.getElementById('fact')!.textContent=title+' · '+facts[id]
    trigger.setAttribute('aria-label','Explore scenes, current scene '+title)
    document.title=title+' · Singularity'
    for(const button of options)button.setAttribute('aria-pressed',String(button.dataset.scene===id))
  }
}
