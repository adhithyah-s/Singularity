// Run after npm run build. Deploy only the printed directory with the Vercel CLI.
import { copyFile, mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import headers from './headers.json' with { type: 'json' }

const staging = resolve('.browser-check')
await mkdir(staging, { recursive: true })
const site = await mkdtemp(join(staging, 'vercel-'))
const assets = (await readdir('dist/assets')).filter(file => /\.(js|css|webp|woff2)$/.test(file))
if (!assets.some(file => /^index-.*\.js$/.test(file))) throw Error('Run npm run build first')
const vision=(await readdir('dist/assets')).find(name=>/^vision-[0-9a-f]{16}$/.test(name))
if(!vision)throw Error('Build the versioned hand assets first')
const files = [
  'index.html', 'diagnostics.html', 'orbit.svg', 'first-light.jpg', 'assets/'+vision+'/models/hand_landmarker.task',
  'licenses/cormorant-OFL.txt', 'licenses/plex-OFL.txt',
  'licenses/three-MIT.txt', 'licenses/mediapipe-LICENSE.txt', 'licenses/mediapipe-NOTICE.txt',
  ...assets.map(file => 'assets/' + file),
  ...['vision_wasm_internal', 'vision_wasm_module_internal'].flatMap(name =>
    ['js', 'wasm'].map(ext => 'assets/'+vision+'/mediapipe/wasm/' + name + '.' + ext))
]
for (const file of files) {
  const target = join(site, 'public', file)
  await mkdir(dirname(target), { recursive: true })
  await copyFile(join('dist', file), target)
}
const config = {
  framework: null, buildCommand: null, outputDirectory: 'public',
  headers: [
    { source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) },
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }
  ]
}
await writeFile(join(site, 'vercel.json'), JSON.stringify(config, null, 2))
console.log(site)
