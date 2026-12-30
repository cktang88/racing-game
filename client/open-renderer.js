import { embedded } from './assets.js'
import { renderBridge } from './render-bridge.js'
import { viewport } from './race-display.js'

// A worker can load without ever replying, even if no error is reported.
// Give the initial download and adapter request time to finish. Once ready,
// the bridge owns the worker and slow frames have no such deadline.
export function startRenderWorker(worker, screen, choice, size) {
  let timer
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Render worker did not start')), 30000)
    worker.onmessage = ({ data }) => {
      if (data?.op === 'ready') resolve(data)
      else reject(new Error(data?.error || 'No offscreen renderer'))
    }
    worker.onerror = event => {
      event.preventDefault()
      reject(new Error(event.message))
    }
    worker.onmessageerror = () => reject(new Error('Unreadable render worker reply'))
    worker.postMessage({ op: 'start', canvas: screen, choice, size }, [screen])
  }).finally(() => {
    clearTimeout(timer)
    worker.onmessage = worker.onerror = worker.onmessageerror = null
  })
}

async function offThread(canvas, choice, encounters, fail) {
  let worker
  try {
    worker = new Worker(new URL('./render-worker.js', import.meta.url), { type: 'module' })
    const screen = canvas.transferControlToOffscreen()
    const info = await startRenderWorker(worker, screen, choice, viewport())
    const world = renderBridge(worker, info.software, encounters, fail)
    worker.postMessage({ op: 'resize', size: viewport() })
    document.body.dataset.renderer = info.renderer
    document.body.dataset.drawing = 'worker'
    return world
  } catch (error) {
    worker?.terminate()
    console.warn('Using the local renderer.', error)
    // A transferred surface cannot acquire a second context. Input
    // listeners stay on the parent when we replace the canvas.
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
