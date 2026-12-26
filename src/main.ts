import { mountFirstLight, WebGLUnavailable } from './render/firstLight'

const canvas = document.querySelector('canvas')!
const problem = document.querySelector<HTMLElement>('#problem')!
function fail(error: unknown) {
  console.error(error)
  canvas.dataset.ready = 'false'
  problem.querySelector('span')!.textContent = error instanceof WebGLUnavailable
    ? 'Singularity needs WebGL 2. Enable graphics acceleration in your browser and reload.'
    : 'Something went wrong loading the simulation. Reload the page to try again.'
  problem.hidden = false
}
try {
  const cleanup = mountFirstLight(canvas, fail)
  import.meta.hot?.dispose(cleanup)
} catch (error) { fail(error) }

const fullscreen = document.querySelector<HTMLButtonElement>('#fullscreen')!
fullscreen.hidden = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
  fullscreen.setAttribute('aria-label', label)
  fullscreen.title = label
  fullscreen.querySelector('path')!.setAttribute('d', document.fullscreenElement
    ? 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5'
    : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')
})
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { fullscreen.hidden = true }
}
