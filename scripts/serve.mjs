// Loopback-only static server for the unpacked build. Requires only Node 24.
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat,readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,extname} from 'node:path'
import {execFile} from 'node:child_process'
import policy from './headers.json' with {type:'json'}

const root=fileURLToPath(new URL('../dist/',import.meta.url))
const port=Number(process.env.PORT||4173)
const url='http://localhost:'+port
const types={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.task':'application/octet-stream',
  '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'
}
const files=new Map()
async function index(dir=''){
  for(const entry of await readdir(join(root,dir),{withFileTypes:true})){
    const name=dir+'/'+entry.name
    if(entry.isDirectory())await index(name)
    else if(entry.isFile()&&types[extname(name)]){
      const path=join(root,name)
      files.set(name,{path,size:(await stat(path)).size,type:types[extname(name)]})
    }
  }
}
await index()
if(!files.has('/index.html'))throw Error('Missing dist/index.html. Build the project or extract the entire ZIP first.')
files.set('/',files.get('/index.html'))
const server=createServer((req,res)=>{
  const send=code=>res.writeHead(code,policy).end()
  if(req.method!=='GET'&&req.method!=='HEAD')return send(405)
  if(req.headers.host!=='localhost:'+port&&req.headers.host!=='127.0.0.1:'+port)return send(403)
  const file=files.get(req.url.split('?')[0])
  if(!file)return send(404)
  res.writeHead(200,{...policy,'Content-Type':file.type,'Content-Length':file.size,'Cache-Control':'no-store'})
  if(req.method==='HEAD')return res.end()
  const stream=createReadStream(file.path)
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
})
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'Port '+port+' is busy. Close the earlier preview or change PORT.':err.message)
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
  console.log('Singularity is running at '+url+'   Press Ctrl+C to stop.')
  if(process.argv.includes('--open')&&process.platform==='win32'){
    execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},error=>{
      if(error)console.log('Open '+url+' in Chrome or Edge.')
    })
  }
})
