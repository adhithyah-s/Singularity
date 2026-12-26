import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// The observatory fades independently of the simulation. Use the app's PNG
// export to compare every WebGL pixel, without the controls or focus outline.
export async function simulationImage(page:Page){
  const pending=page.waitForEvent('download')
  await page.keyboard.press('p')
  const file=await pending
  try{return await readFile(await file.path())}
  finally{await file.delete()}
}

// Distinguish real scene motion from one-level rounding of blended dust
// at a handful of pixels. Never ignore a larger change, even in one channel.
export async function sameScene(page:Page, a:Buffer, b:Buffer){
  if(a.equals(b)) return true
  return page.evaluate(async ([left,right])=>{
    async function decode(encoded:string){
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
      const {width,height}=image
      const canvas=new OffscreenCanvas(width,height)
      const context=canvas.getContext('2d')!
      context.drawImage(image,0,0)
      image.close()
      return context.getImageData(0,0,width,height).data
    }
    const [x,y]=await Promise.all([decode(left),decode(right)])
    if(x.length!==y.length) return false
    let rounded=0
    for(let i=0;i<x.length;i++){
      if(x[i]===y[i]) continue
      if(Math.abs(x[i]-y[i])>1 || ++rounded>32) return false
    }
    return true
  },[a.toString('base64'),b.toString('base64')])
}
