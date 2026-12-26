// Offline, silent 60 Hz captures. Advance the production renderer by two
// physics ticks per frame, including normal damping and pointer controls.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir,copyFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'localhost',port:4190,strictPort:true}})
let browser
try{
  await mkdir('.browser-check',{recursive:true})
  await mkdir('release',{recursive:true})
  browser=await chromium.launch({channel:'chrome'})
  const names=process.argv.includes('--lava')?
    {'lava-world':'Lava-World','lava-fountains':'Lava-Fountains'}:
    {'planetary-nebula':'Planetary-Nebula','white-dwarf':'White-Dwarf'}
  for(const [scene,name] of Object.entries(names)){
    const page=await browser.newPage({viewport:{width:1920,height:1080},permissions:[],reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text())})
    await page.addInitScript(()=>{
      const pending=new Map()
      let serial=0,frame=0
      window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial}
      window.cancelAnimationFrame=id=>pending.delete(id)
      window.advance=()=>{
        const tasks=[...pending.values()]
        pending.clear()
        const time=++frame*1000/60
        for(const task of tasks)task(time)
      }
      addEventListener('pointerdown',e=>window.dragId=e.pointerId,{once:true})
      navigator.mediaDevices.getUserMedia=async()=>{throw Error('No capture permitted')}
    })
    await page.goto('http://localhost:4190/?scene='+scene+'&seed=42')
    await page.evaluate(()=>{
      document.querySelector('#adaptive').checked=false
      window.advance()
      if(document.querySelector('canvas').dataset.ready!=='true')throw Error('Renderer not ready')
    })
    await page.mouse.move(260,550)
    await page.mouse.down({button:'right'})
    const capture=page.waitForEvent('download',{timeout:300000})
    const stats=await page.evaluate(async scene=>{
      if(!window.dragId)throw Error('No pointer capture')
      const canvas=document.querySelector('canvas')
      const fps=60,frames=fps*12
      const config={codec:'vp8',width:canvas.width,height:canvas.height,framerate:fps,
        bitrate:18000000,latencyMode:'realtime'}
      if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('VP8 encoder unavailable')
      const packets=[]
      let error
      const encoder=new VideoEncoder({
        output(chunk){
          const bytes=new Uint8Array(chunk.byteLength)
          chunk.copyTo(bytes)
          packets.push({bytes,ms:Math.round(chunk.timestamp/1000),key:chunk.type==='key'})
        },
        error:e=>{error=e}
      })
      encoder.configure(config)
      const nebula=scene==='planetary-nebula'
      const lava=scene.startsWith('lava-')
      let zoom=0
      for(let i=0;i<frames;i++){
        const u=i/(frames-1),ease=u*u*u*(10+u*(6*u-15)),wave=Math.sin(Math.PI*u)**2
        const clientX=260+(lava?-210:nebula?1190:1040)*ease
        const clientY=550+wave*(lava?235:nebula?-270:-372)
        canvas.dispatchEvent(new PointerEvent('pointermove',{pointerId:window.dragId,pointerType:'mouse',
          buttons:2,clientX,clientY,bubbles:true}))
        const target=wave*(lava?(scene==='lava-world'?.17:-.065):nebula?-.11:.12)
        canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:(zoom-target)/.0011,cancelable:true}))
        zoom=target
        window.advance()
        const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps)})
        try{encoder.encode(frame,{keyFrame:i%fps===0})}finally{frame.close()}
        if(encoder.encodeQueueSize>=4||i%15===14)await encoder.flush()
        if(error)throw error
      }
      await encoder.flush()
      encoder.close()
      if(packets.length!==frames||packets.some((p,i)=>p.ms!==Math.round(1000*i/fps)))throw Error('Frame lost')
      // One silent VP8 track, with a seek cue at each independently decodable cluster.
      const uint=(n,length=1)=>Uint8Array.from({length},(_,i)=>Math.floor(n/256**(length-i-1))&255)
      const tag=(id,...parts)=>{
        const payload=new Blob(parts)
        if(payload.size>=2**28-1)throw Error('Element too large')
        return new Blob([uint(id,Math.ceil(Math.log2(id+1)/8)),uint(2**28+payload.size,4),payload])
      }
      const number=(id,n,width)=>tag(id,uint(n,width))
      const header=tag(0x1a45dfa3,number(0x4286,1),number(0x42f7,1),number(0x42f2,4),
        number(0x42f3,8),tag(0x4282,'webm'),number(0x4287,4),number(0x4285,2))
      const duration=new DataView(new ArrayBuffer(8))
      duration.setFloat64(0,frames*1000/fps)
      const info=tag(0x1549a966,number(0x2ad7b1,1000000,3),tag(0x4489,duration),tag(0x4d80,'Singularity'),tag(0x5741,'WebCodecs'))
      const video=tag(0xe0,number(0xb0,canvas.width,2),number(0xba,canvas.height,2))
      const tracks=tag(0x1654ae6b,tag(0xae,number(0xd7,1),number(0x73c5,1),number(0x83,1),
        tag(0x86,'V_VP8'),number(0x23e383,Math.round(1e9/fps),4),video))
      const clusters=[],cues=[]
      let offset=info.size+tracks.size
      for(let i=0;i<packets.length;i+=fps){
        if(!packets[i].key)throw Error('Missing random access point')
        const base=packets[i].ms
        const blocks=packets.slice(i,i+fps).map(p=>tag(0xa3,uint(0x81),uint(p.ms-base,2),uint(p.key?128:0),p.bytes))
        const cluster=tag(0x1f43b675,number(0xe7,base,2),...blocks)
        clusters.push(cluster)
        cues.push(tag(0xbb,number(0xb3,base,2),tag(0xb7,number(0xf7,1),number(0xf1,offset,4))))
        offset+=cluster.size
      }
      const file=new Blob([header,tag(0x18538067,info,tracks,...clusters,tag(0x1c53bb6b,...cues))],{type:'video/webm'})
      const a=document.createElement('a')
      a.download='preview.webm'
      a.href=URL.createObjectURL(file)
      a.click()
      return {frames,bytes:file.size,time:document.querySelector('time').textContent}
    },scene)
    const temp='.browser-check/'+scene+'-60.webm'
    await (await capture).saveAs(temp)
    console.log('Encoded',scene,stats)
    await page.close()
    assert.deepEqual(errors,[])
    const check=await browser.newPage()
    await check.setContent('<input type=file><video muted></video>')
    await check.locator('input').setInputFiles(temp)
    const result=await check.evaluate(async()=>{
      const v=document.querySelector('video')
      v.src=URL.createObjectURL(document.querySelector('input').files[0])
      const end=new Promise((resolve,reject)=>{
        v.onended=resolve
        v.onerror=()=>reject(Error('Video decoder failure'))
        setTimeout(()=>reject(Error('Video timeout')),30000)
      })
      await v.play()
      await end
      const quality=v.getVideoPlaybackQuality()
      return [v.videoWidth,v.videoHeight,v.duration,quality.totalVideoFrames,quality.droppedVideoFrames]
    })
    console.log('Decoded',scene,result)
    assert.deepEqual(result.slice(0,4),[1920,1080,12,720])
    await check.close()
    await copyFile(temp,'release/Singularity-'+name+'-60.webm')
  }
}finally{
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}