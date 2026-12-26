import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

declare const __VISION_ROOT__:string

async function check() {
  const base = self.location.origin + __VISION_ROOT__
  const files = await FilesetResolver.forVisionTasks(base + '/mediapipe/wasm', true)
  const detector = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: base + '/models/hand_landmarker.task', delegate: 'CPU' },
    numHands: 2, runningMode: 'VIDEO',minHandDetectionConfidence:.6,
    minHandPresenceConfidence:.6,minTrackingConfidence:.55
  })
  try {
    const canvas = new OffscreenCanvas(640, 480)
    canvas.getContext('2d')!.fillRect(0, 0, 640, 480)
    const frame = canvas.transferToImageBitmap()
    try {
      const result = detector.detectForVideo(frame, 0)
      if (result.landmarks.length !== 0) throw Error('Unexpected detection in blank frame')
    } finally { frame.close() }
  } catch(error){ detector.close(); throw error }
  const meter=new OffscreenCanvas(12,9).getContext('2d',{willReadFrequently:true})!
  let lastMeter=-Infinity,dim=false
  self.onmessage=({data})=>{
    const frame:ImageBitmap=data.frame
    try{
      const start=performance.now()
      const result=detector.detectForVideo(frame,data.time)
      if(!result.landmarks.length&&data.time-lastMeter>=500){
        lastMeter=data.time
        meter.drawImage(frame,0,0,12,9)
        const pixels=meter.getImageData(0,0,12,9).data
        let light=0
        for(let i=0;i<pixels.length;i+=4)light+=pixels[i]+2*pixels[i+1]+pixels[i+2]
        dim=light/pixels.length<35
      }
      self.postMessage({time:data.time,dim,inference:performance.now()-start,width:frame.width,height:frame.height,
        hands:result.landmarks.map((points,i)=>({points,side:result.handedness[i]?.[0]?.categoryName}))})
    }catch(error){self.postMessage({error:String(error)})}
    finally{frame.close()}
  }
}
check().then(() => self.postMessage({ok:true}))
  .catch(error => self.postMessage({ok:false, error:String(error)}))
