import { maxBytes, validateReplay } from './core/replay'

async function decode(fragment:string){
  const data=atob(fragment.replaceAll('-','+').replaceAll('_','/'))
  const bytes=Uint8Array.from(data,char=>char.charCodeAt(0))
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const decoder=new TextDecoder()
  let text='',size=0
  for(;;){
    const chunk=await reader.read()
    if(chunk.done)return text+decoder.decode()
    size+=chunk.value.length
    if(size>maxBytes){
      await reader.cancel()
      throw Error('Shared run exceeds size limit')
    }
    text+=decoder.decode(chunk.value,{stream:true})
  }
}

self.onmessage=async({data})=>{
  try{
    const text=typeof data==='string'?data:await decode(data.fragment)
    self.postMessage(validateReplay(text))
  }catch{self.postMessage(null)}
}
