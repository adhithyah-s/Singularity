import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import headers from './scripts/headers.json' with { type: 'json' }

// MediaPipe resolves its own filenames. Version the directory as a unit so
// a new JS loader can never pick up a stale WASM binary or model.
function visionAssets():Plugin {
  const files=['models/hand_landmarker.task',...['vision_wasm_internal','vision_wasm_module_internal']
    .flatMap(name=>['js','wasm'].map(ext=>'mediapipe/wasm/'+name+'.'+ext))]
  let prefix=''
  return {
    name:'singularity-vision-assets',
    config(_,env){
      if(env.command==='build'){
        const hash=createHash('sha256')
        for(const file of files)hash.update(file).update(readFileSync('public/'+file))
        prefix='assets/vision-'+hash.digest('hex').slice(0,16)
      }
      return {define:{__VISION_ROOT__:JSON.stringify(prefix?'/'+prefix:'')}}
    },
    generateBundle(){
      const emit=(name:string,fileName:string)=>this.emitFile({
        type:'asset',fileName,source:readFileSync('public/'+name)
      })
      for(const file of files)emit(file,prefix+'/'+file)
      for(const file of ['orbit.svg','first-light.jpg',...readdirSync('public/licenses').map(name=>'licenses/'+name)])emit(file,file)
    }
  }
}

// Send the policy on worker responses too. A page-only meta tag would leave
// the model worker free to contact the SDK's external logging endpoint.
const policy = headers['Content-Security-Policy']
export default defineConfig({
  plugins:[visionAssets()],
  build: {
    copyPublicDir:false,
    rolldownOptions: { input: ['index.html', 'diagnostics.html'] }
  },
  server: { headers: { ...headers, 'Content-Security-Policy': policy.replace(
    "connect-src 'self'", "connect-src 'self' ws://localhost:5173"
  ) } },
  preview: { headers }
})
