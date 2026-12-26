import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile, rename, readdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const models = join(root, 'public/models')
const model = join(models, 'hand_landmarker.task')
const staged = model + '.part'
const source = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const expected = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
await mkdir(models, { recursive: true })
if (!existsSync(model) && !existsSync(staged)) {
  const response = await fetch(source, { signal: AbortSignal.timeout(90000) })
  if (!response.ok) throw Error('Hand model download failed with HTTP ' + response.status)
  await writeFile(staged, Buffer.from(await response.arrayBuffer()), { flag: 'wx' })
}
const file = existsSync(model) ? model : staged
const data = await readFile(file)
if (data.length !== 7819105 || createHash('sha256').update(data).digest('hex') !== expected) {
  throw Error('Unexpected hand model. Check the file before using it: ' + file)
}
if (file === staged) await rename(staged, model)
const wasm = join(root, 'public/mediapipe/wasm')
const pkg = join(root, 'node_modules/@mediapipe/tasks-vision/wasm')
await mkdir(wasm, { recursive: true })
const files = (await readdir(pkg)).filter(name => /\.(js|wasm)$/.test(name))
if (!files.includes('vision_wasm_internal.wasm')) throw Error('Vision runtime missing')
for (const name of files) await copyFile(join(pkg, name), join(wasm, name))
const licenses=join(root,'public/licenses')
await mkdir(licenses,{recursive:true})
for(const [name,path] of [
  ['cormorant-OFL.txt','@fontsource/cormorant-garamond/LICENSE'],
  ['plex-OFL.txt','@fontsource/ibm-plex-sans/LICENSE'],
  ['three-MIT.txt','three/LICENSE'],
  ['mediapipe-LICENSE.txt','@mediapipe/tasks-vision/LICENSE'],
  ['mediapipe-NOTICE.txt','@mediapipe/tasks-vision/NOTICE']
])await copyFile(join(root,'node_modules',path),join(licenses,name))
console.log('Verified hand model and staged ' + files.length + ' local MediaPipe files.')
