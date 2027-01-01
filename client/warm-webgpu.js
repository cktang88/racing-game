import { revealShaders } from './warm-grid.js'

// Three uploads vertex and index data as part of compileAsync. A distant
// road section often shares its shader with the start line but has its own
// big buffers. Include one example of each in this pass only. The actual
// grid draws can keep skipping repeated layouts.
function prepareBuffers(scene, prepare) {
  const seen = new Set(), mapped = new Set()
  function include(object, attribute, used = seen) {
    const buffer = attribute?.data ?? attribute
    if (buffer?.array?.byteLength > 64 * 1024 && !used.has(buffer)) {
      used.add(buffer)
      object.layers.enable(0)
    }
  }
  scene.traverse(object => {
    prepare(object)
    const geometry = object.geometry
    if (!geometry || !object.material) return
    include(object, geometry.index)
    // The body and its vinyl share geometry. A solid paint shader never
    // reads the UVs, so it cannot stand in for the first textured draw.
    for (const key in geometry.attributes)
      include(object, geometry.attributes[key], key === 'uv' && object.material.map ? mapped : seen)
    include(object, object.instanceMatrix)
    include(object, object.instanceColor)
  })
}

// The first grid picture has already allocated the targets. Compile their
// hidden variants before racing, keeping the scene visible between yields.
export async function warmTiers({ renderer, scene, prepare, effects, fast, paint, wanted, report }) {
  if (!wanted()) return
  const tier = effects || fast
  if (tier) {
    report?.('Compiling shaders')
    function progress({ loaded, total }) {
      if (wanted()) report('Compiling shaders', loaded, total)
    }
    const undo = revealShaders(scene)
    let ready
    try {
      prepareBuffers(scene, prepare)
      ready = renderer.compileGrid(tier.world, report && progress)
    } finally {
      undo()
    }
    await ready
  }

  // Only a draw builds the shadow pass and the postprocessing pipelines.
  // Reveal one example of each effect, then replace that picture before
  // yielding. Warm both upscaled and direct rendering: changing the final
  // target makes Three build another RTT shader at the first tier switch.
  function draw(tier, fraction) {
    const undo = revealShaders(scene)
    try {
      // Three's render-to-texture and upscaling nodes update only once
      // per frame. These pictures share an animation tick, so advance
      // the frame ID without advancing the clock before each one.
      renderer.updateFrame(0)
      paint(fraction, () => tier.render(false))
    } finally {
      undo()
      renderer.updateFrame(0)
      tier.render(false)
    }
  }
  if (effects && wanted()) {
    report?.('Preparing shadows')
    draw(effects, 0.9375)
  }
  if (fast && wanted()) {
    report?.(effects ? 'Preparing adaptive shaders' : 'Preparing upscaling')
    const shadows = renderer.shadowMap.enabled
    renderer.shadowMap.enabled = false
    try {
      draw(fast, 2 / 3)
    } finally {
      renderer.shadowMap.enabled = shadows
    }
  }
  if (wanted()) {
    report?.('Finishing GPU work')
    await renderer.backend.device.queue.onSubmittedWorkDone()
  }
}
