import { embedded } from './assets.js'
import { renderBridge } from './render-bridge.js'
import { viewport } from './race-display.js'

async function offThread(canvas, choice, encounters, fail) {
  let worker
  try {
    worker = new Worker(new URL('./render-worker.js', import.meta.url), { type: 'module' })
    const screen = canvas.transferControlToOffscreen()
    const info = await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.op === 'ready') resolve(data)
        else reject(new Error(data.error || 'No offscreen renderer'))
      }
      worker.onerror = event => {
        event.preventDefault()
        reject(new Error(event.message))
      }
      worker.postMessage({ op: 'start', canvas: screen, choice, size: viewport() }, [screen])
    })
    const world = renderBridge(worker, info.software, encounters, fail)
    worker.postMessage({ op: 'resize', size: viewport() })
    document.body.dataset.renderer = info.renderer
    document.body.dataset.drawing = 'worker'
    return world
  } catch (error) {
    worker?.terminate()
    console.warn('Using the local renderer.', error)
    // A transferred surface cannot acquire a second context. No input
    // listeners have been registered on the original element yet.
    canvas.replaceWith(canvas.cloneNode())
  }
}

export async function openRenderer(encounters, fail) {
  const canvas = document.getElementById('scene')
  const params = new URLSearchParams(location.search)
  if (
    !embedded &&
    params.get('thread') !== '0' &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    canvas.transferControlToOffscreen
  ) {
    const world = await offThread(canvas, params.get('gpu'), encounters, fail)
    if (world) return world
  }
  const [{ createWorld }, { graphics }] = await Promise.all([import('./world.js'), import('./graphics.js')])
  const gpu = await graphics(document.getElementById('scene'))
  const current = document.getElementById('scene')
  document.body.dataset.renderer = gpu ? 'webgpu' : 'webgl'
  document.body.dataset.drawing = 'local'
  current.addEventListener('webglcontextlost', () => fail('device'))
  if (gpu) gpu.renderer.onDeviceLost = () => fail('device')
  return createWorld(current, gpu, true, encounters)
}
