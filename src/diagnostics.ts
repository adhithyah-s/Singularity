import * as THREE from 'three'

function status(id: string, ok: boolean, message: string) {
  const element = document.getElementById(id)!
  element.dataset.ok = String(ok)
  element.textContent = message
}

const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
const benchmark=button('benchmark')
benchmark.disabled=true

// Independent of the First Light scene so graphics failures can be isolated.
try {
  const canvas = document.querySelector('canvas')!
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03050b)
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  camera.position.z = 5
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshStandardMaterial({ color: 0x738ca9, roughness: 0.93 }))
  const key = new THREE.DirectionalLight(0xffddb0, 8)
  key.position.set(-1, 0.6, -1.8)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: halo(), blending: THREE.AdditiveBlending, depthWrite: false
  }))
  glow.position.set(-0.45, 0.27, -0.5)
  glow.scale.setScalar(5)
  moon.add(glow)
  const positions = new Float32Array(12000)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (Math.random() - 0.5) * 26
    positions[i + 1] = (Math.random() - 0.5) * 16
    positions[i + 2] = -2 - Math.random() * 10
  }
  const sky = new THREE.BufferGeometry()
  sky.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  scene.add(moon, key, new THREE.AmbientLight(0x7eaaff, 0.045),
    new THREE.Points(sky, new THREE.PointsMaterial({ size: 0.013, color: 0x73869e })))
  const draw = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    const small = innerWidth < 761
    moon.scale.setScalar(small ? Math.min(0.69, camera.aspect * 1.2) : Math.min(1.36, camera.aspect * 0.71))
    moon.position.set(small ? 0 : camera.aspect * 0.97, small ? 1.14 : 0, 0)
    renderer.render(scene, camera)
    const gl = renderer.getContext()
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('WebGL draw failed')
    status('graphics', true, 'Frame rendered')
  }
  draw()
  window.addEventListener('resize', draw)
  benchmark.disabled=false
  benchmark.onclick=()=>{
    benchmark.disabled=true
    status('fps',false,'Measuring…')
    let start=0,frames=0,interrupted=false
    const markHidden=()=>{if(document.hidden)interrupted=true}
    document.addEventListener('visibilitychange',markHidden)
    const frame=(now:number)=>{
      if(!start)start=now
      try{
        renderer.render(scene,camera)
        if(!interrupted&&now-start<3000){
          frames++
          requestAnimationFrame(frame)
          return
        }
        const fps=Math.round(1000*frames/(now-start))
        if(!interrupted&&fps>0){
          const preset=fps>=90?'High':fps>=50?'Balanced':'Eco'
          status('fps',true,fps+' FPS · Try '+preset)
        }else status('fps',false,'Retry in a visible tab')
      }catch{status('fps',false,'Check WebGL')}
      document.removeEventListener('visibilitychange',markHidden)
      benchmark.disabled=false
    }
    requestAnimationFrame(frame)
  }
} catch (error) {
  console.error(error)
  status('graphics', false, 'Check graphics acceleration')
}

function halo() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256)
  gradient.addColorStop(0, '#ffb368')
  gradient.addColorStop(0.32, '#f47d3748')
  gradient.addColorStop(1, '#47240800')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 512)
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

try {
  const worker = new Worker(new URL('./vision.worker.ts', import.meta.url), {type:'module'})
  const finish = (ok: boolean, message: string) => {
    clearTimeout(timeout)
    worker.terminate()
    status('vision', ok, message)
  }
  const timeout = setTimeout(() => finish(false, 'Test timed out'), 30000)
  worker.onmessage = ({data}) => {
    if (data.error) console.error(data.error)
    finish(data.ok, data.ok ? 'Inference passed' : 'Check local assets')
  }
  worker.onerror = () => finish(false, 'Worker failed')
} catch (error) {
  console.error(error)
  status('vision', false, 'Worker unavailable')
}

const cameraButton=button('checkCamera')
let testStream:MediaStream|undefined
let cameraGeneration=0
function finishCamera(ok:boolean,message:string){
  cameraGeneration++
  testStream?.getTracks().forEach(track=>track.stop())
  testStream=undefined
  cameraButton.textContent='Test camera'
  status('cameraTest',ok,message)
}
function cancelCamera(){
  if(cameraButton.textContent==='Cancel test')finishCamera(false,'Off')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelCamera()})
window.addEventListener('pagehide',cancelCamera)
cameraButton.onclick=async()=>{
  if(cameraButton.textContent==='Cancel test'){cancelCamera();return}
  const id=++cameraGeneration
  cameraButton.textContent='Cancel test'
  status('cameraTest',false,'Waiting for permission')
  const video=document.createElement('video')
  video.muted=true
  video.playsInline=true
  const timeout=window.setTimeout(()=>{
    if(id===cameraGeneration)finishCamera(false,'Timed out · Off')
  },15000)
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false})
    if(id!==cameraGeneration){stream.getTracks().forEach(track=>track.stop());return}
    testStream=stream
    video.srcObject=stream
    await video.play()
    if(id===cameraGeneration)finishCamera(true,video.videoWidth+' × '+video.videoHeight+' · Off')
  }catch(error){
    if(id===cameraGeneration)finishCamera(false,error instanceof Error&&error.name==='NotAllowedError'?'Permission denied · Off':'Unavailable · Off')
  }finally{
    clearTimeout(timeout)
    video.srcObject=null
  }
}

const audioButton=button('checkAudio')
audioButton.onclick=async()=>{
  audioButton.disabled=true
  let context:AudioContext|undefined
  try{
    context=new AudioContext()
    await context.resume()
    const tone=context.createOscillator(),gain=context.createGain()
    tone.frequency.value=330
    tone.connect(gain).connect(context.destination)
    const time=context.currentTime
    gain.gain.setValueAtTime(0,time)
    gain.gain.linearRampToValueAtTime(.055,time+.045)
    gain.gain.exponentialRampToValueAtTime(.0001,time+.64)
    await new Promise<void>(done=>{
      tone.onended=()=>done()
      tone.start(time)
      tone.stop(time+.65)
    })
    status('audioTest',true,'Tone sent to output')
  }catch{status('audioTest',false,'Audio unavailable')}
  finally{audioButton.disabled=false;void context?.close()}
}

button('copy').onclick=async()=>{
  const message=document.querySelector('output')!
  const report=document.querySelector('textarea')!
  const rows=Array.from(document.querySelectorAll('dl div'),row=>row.querySelector('dt')!.textContent+' — '+row.querySelector('dd')!.textContent)
  report.value=['Singularity · System check',innerWidth+' × '+innerHeight+' · DPR '+devicePixelRatio,...rows].join('\n')
  try{
    await navigator.clipboard.writeText(report.value)
    report.hidden=true
    message.textContent='Report copied'
  }catch{
    report.hidden=false
    report.select()
    message.textContent='Copy the selected report'
  }
}
