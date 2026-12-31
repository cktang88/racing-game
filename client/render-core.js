import { graphics } from './graphics.js'
import { createWorld, gridReady } from './world.js'
import { directImages } from './paint-source.js'
import { workerBuild } from './worker-build.js'

// Only pixels and label positions come back from this worker. The game,
// controls, sound, HUD and the driver's private timeline stay in the page.
let world, resize, plates, ages
const builder = workerBuild()
const display = {
  instruments: [],
  onResize(listener) {
    resize = listener
  },
  grid() {
    plates = null
  },
  place(labels) {
    plates = labels
  }
}

async function start({ canvas, choice, size }) {
  display.size = size
  let reason
  const gpu = await graphics(canvas, choice, why => (reason = why))
  directImages(!!gpu)
  world = createWorld(canvas, gpu, true, () => ages, display)
  const lost = () => postMessage({ op: 'lost' })
  canvas.addEventListener('webglcontextlost', lost)
  if (gpu) gpu.renderer.onDeviceLost = lost
  postMessage({ op: 'ready', renderer: gpu ? 'webgpu' : 'webgl', software: world.software, name: world.gpuName, reason })
}

function render(packet) {
  const { args, sequence, mode, first } = packet
  ages = packet.ages
  if (ages && packet.faro !== undefined) ages.faro = packet.faro
  if (ages && packet.scoop !== undefined) ages.scoop = packet.scoop
  display.showNames = packet.showNames
  plates = null
  display.presenting = first
    ? () => postMessage({ op: 'loading', sequence, status: world.loadingStatus(mode) })
    : null
  const drawn = world.render(...args)
  const labels = plates
  function answer() {
    // Never present a menu or start the countdown on shader submission.
    // Checking a fence is non-blocking and the page can change its mind.
    // Software GL already fences every draw. Wait here so a blocked
    // rasterizer cannot accept newer poses just to drop them on the floor.
    if ((first || (world.software && mode === 'race')) && drawn && !world.drawComplete()) {
      setTimeout(answer, 8)
      return
    }
    postMessage({
      op: 'frame',
      sequence,
      drawn: drawn === gridReady ? false : drawn,
      gridReady: drawn === gridReady,
      labels,
      stale: world.stale,
      resolution: world.resolution,
      settled: mode !== 'race' && world.settled,
      status: drawn === false ? world.loadingStatus(mode) : null
    })
  }
  if (first && drawn === false) builder.resume(world, mode, answer)
  else answer()
}

export function receive({ data }) {
  // Release the previous packet before changing its course or grid.
  if (data.op === 'call' || data.op === 'resize') builder.cancel()
  switch (data.op) {
    case 'start':
      start(data).catch(error => postMessage({ op: 'failed', error: error.message }))
      break
    case 'frame':
      render(data)
      break
    case 'resize':
      Object.assign(display.size, data.size)
      resize()
      break
    case 'panels':
      display.instruments.length = 0
      display.instruments.push(...data.bounds)
      break
    case 'portrait':
    case 'photograph':
      world[data.op]().then(
        value => postMessage({ op: 'photo', key: data.key, value }),
        () => postMessage({ op: 'photo', key: data.key, value: null })
      )
      break
    case 'call':
      world[data.name](...data.args)
      break
  }
}
