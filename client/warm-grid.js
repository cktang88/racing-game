import { endFrame, visitSteps } from './build-steps.js'

// Three checks shader logs and discovers uniform and attribute locations
// at first use. A synchronous query behind a queued race draw can stall
// the worker, so prime hidden effects in the grid's loading slices.
export function* warmShaders(renderer, ready, worker, now = () => performance.now(), limit = 2200) {
  let compiled
  ready.then(
    () => { compiled = true },
    () => { compiled = false }
  )
  const until = now() + limit
  while (compiled === undefined && now() < until) yield endFrame
  if (!compiled || !worker) return
  // A late car update can dispose programs between loading slices.
  let prepared = true
  for (const program of renderer.info.programs.slice()) {
    if (program.program) {
      if (program.isReady()) program.getUniforms()
      else prepared = false
    }
    yield
  }
  return prepared
}

// Show the renderer one example of every shader the race can need, including
// effects that are still hidden. WebGPU builds a pipeline per material and
// vertex layout. More copies would only repeat work. Lights stay as they
// are, since their number is part of every lit shader. Returns an undo.
export function revealShaders(scene) {
  const seen = new Set(),
    saved = []
  const layout = object => {
    const { attributes, index, morphAttributes } = object.geometry
    const fields = Object.entries(attributes).map(
      ([name, a]) => name + a.itemSize + (a.array ?? a.data?.array)?.constructor.name + !!a.normalized + !!a.isInterleavedBufferAttribute
    )
    return [
      object.type,
      [object.material].flat().map(m => m.uuid),
      fields.sort(),
      !!index,
      Object.keys(morphAttributes ?? {}),
      !!object.isInstancedMesh,
      !!object.instanceColor,
      !!object.isSkinnedMesh,
      object.receiveShadow
    ].join('|')
  }
  function visit(object, shown) {
    shown &&= object.visible
    saved.push([object, object.visible, object.frustumCulled, object.layers.mask])
    if (object.isLight) object.visible = shown
    else {
      object.visible = true
      object.frustumCulled = false
      if (object.geometry && object.material) {
        const key = layout(object)
        // Zero layers skip this object but still visit its children.
        if (seen.has(key)) object.layers.mask = 0
        else if (object.layers.mask) seen.add(key)
      }
    }
    for (const child of object.children) visit(child, shown)
  }
  for (const child of scene.children) visit(child, true)
  return () => {
    for (const [object, visible, culled, mask] of saved) {
      object.visible = visible
      object.frustumCulled = culled
      object.layers.mask = mask
    }
  }
}

// Scope the upload cache to a renderer. A stream upgrade can replace the
// source of the same texture object or dispose its backing allocation.
export function gridWarmer(renderer) {
  const uploaded = new WeakMap()
  function release({ target }) {
    uploaded.delete(target)
    target.removeEventListener('dispose', release)
  }
  return function* warmGrid(scene) {
    const materials = new Set(),
      images = new Set()
    function collect(map) {
      if (map?.isTexture && !map.isRenderTargetTexture) images.add(map)
    }
    function inspect(material) {
      if (!material || materials.has(material)) return
      materials.add(material)
      for (const map of Object.values(material)) collect(map)
      if (material.uniforms) for (const u of Object.values(material.uniforms)) collect(u?.value)
    }
    yield* visitSteps(scene, object => {
      if (Array.isArray(object.material)) object.material.forEach(inspect)
      else inspect(object.material)
    })
    // Allow one oversized scan through on its own. Group smaller icons to
    // avoid one extra refresh interval per decal, including on rematches.
    let pixels = 0,
      count = 0
    for (const map of images) {
      const image = map.image
      if (!map.version || !image || image.complete === false || uploaded.get(map) === map.version) continue
      const area = (image.width || 0) * (image.height || 0)
      if (count && (count >= 12 || pixels + area > 4 * 1024 * 1024)) {
        yield endFrame
        pixels = count = 0
      }
      renderer.initTexture(map)
      uploaded.set(map, map.version)
      map.addEventListener('dispose', release)
      pixels += area
      count++
      yield
    }
  }
}
