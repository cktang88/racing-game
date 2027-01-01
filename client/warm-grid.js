import { endFrame, visitSteps } from './build-steps.js'

// Three checks shader logs and discovers uniform and attribute locations
// at first use. A synchronous query behind a queued race draw can stall
// the worker, so prime hidden effects in the grid's loading slices.
export function* warmShaders(renderer, ready, worker, now = () => performance.now(), limit = 2200, report, lastProgress) {
  let compiled
  ready.then(
    () => { compiled = true },
    () => { compiled = false }
  )
  const start = now(), until = start + limit
  // A driver making measurable progress can finish its remaining phases.
  // A hung compiler still has the original timeout, even with no callbacks.
  while (compiled === undefined) {
    const deadline = lastProgress ? Math.min(until + limit, Math.max(start, lastProgress()) + limit) : until
    if (now() >= deadline) return false
    yield endFrame
  }
  if (!compiled || !worker) return
  // Three's compileAsync waits for the last program of each material.
  // A shared material can select several programs. Check each live link
  // and cache its uniform and attribute locations before driving.
  const pending = renderer.info.programs.slice()
  const parallel = renderer.extensions?.has('KHR_parallel_shader_compile')
  let done = 0, total = pending.length
  if (total) report?.('Preparing shaders', done, total)
  while (pending.length) {
    let left = 0
    for (const program of pending) {
      if (!program.program) total-- // A car was disposed between slices.
      else if (program.isReady()) {
        program.getUniforms()
        done++
      } else {
        pending[left++] = program
        yield
        continue
      }
      if (total) report?.('Preparing shaders', done, total)
      yield
    }
    if (!left) break
    if (!parallel || now() >= until) return false
    pending.length = left
    yield endFrame
  }
  return true
}

// Show the renderer one example of every shader the race can need, including
// effects that are still hidden. More copies would only repeat work, but
// Three writes more into a WebGPU shader than the material: the number of
// instances, the size of a morph target, the winding of a mirrored mesh and
// the vertex buffer strides. Missing one is a freeze at first sight. Lights
// stay as they are, since their number is part of every lit shader.
// Owners list parts that are swapped in later as userData.spares.
// Returns an undo.
export function revealShaders(scene, select) {
  const seen = new Set(),
    saved = [],
    fitted = []
  const layout = object => {
    const { attributes, index, morphAttributes } = object.geometry
    const fields = Object.entries(attributes).map(([name, a]) =>
      [name, a.itemSize, (a.array ?? a.data?.array)?.constructor.name, !!a.normalized, a.data?.stride, a.offset, !!a.isInstancedBufferAttribute].join()
    )
    const morphs = Object.entries(morphAttributes ?? {}).map(([name, targets]) => name + targets.length)
    return [
      object.type,
      [object.material].flat().map(m => m.uuid),
      fields.sort(),
      index?.array.constructor.name,
      morphs.length ? [morphs, attributes.position.count, !!object.morphTexture] : '',
      object.instanceMatrix?.count,
      object.instanceMatrix?.usage,
      object.instanceColor?.count,
      object.instanceColor?.usage,
      object.matrixWorld.determinant() < 0,
      !!object.isSkinnedMesh,
      object.receiveShadow,
      object.castShadow
    ].join('|')
  }
  function visit(object, shown, keep = false) {
    shown &&= object.visible
    saved.push([object, object.visible, object.frustumCulled, object.layers.mask])
    if (object.isLight) object.visible = shown
    else {
      object.visible = true
      object.frustumCulled = false
      if (object.geometry && object.material) {
        const key = select ? null : layout(object)
        // Zero layers skip this object but still visit its children.
        const include = select ? select(object) : keep || !seen.has(key)
        if (!include) object.layers.mask = 0
        else {
          if (key) seen.add(key)
          // Distant scenery starts on the layer only shadows can see.
          object.layers.enable(0)
        }
      }
    }
    for (const spare of object.userData.spares ?? []) {
      if (!spare || spare.parent) continue
      object.add(spare)
      spare.updateMatrixWorld()
      fitted.push(spare)
    }
    // Always draw a spare mesh. It also keeps its shaders from being freed.
    for (const child of object.children) visit(child, shown, child.isMesh && fitted.includes(child))
  }
  // Hidden branches may never have been placed.
  scene.updateMatrixWorld()
  for (const child of scene.children) visit(child, true)
  return () => {
    for (const [object, visible, culled, mask] of saved) {
      object.visible = visible
      object.frustumCulled = culled
      object.layers.mask = mask
    }
    for (const spare of fitted) spare.removeFromParent()
  }
}

// Some software drivers defer native code generation until the first
// draw, even after a successful link. Exercise newly linked programs with
// one triangle per selected layout on the private HDR target. Nothing
// advances simulation or reaches the canvas. Finish every restore before
// yielding to edits or a rematch.
export function* warmEffects(renderer, target, scene, camera, linked, report) {
  const pending = new Set(renderer.info.programs.filter(p => !linked.has(p)))
  if (!pending.size || renderer.shadowMap.enabled) return
  report('Preparing effects')
  yield endFrame
  const limit = 10, sampledMorphs = new Set()
  while (pending.size && !renderer.shadowMap.enabled) {
    const samples = [], ranges = new Map(), instances = new Map()
    const previous = renderer.getRenderTarget()
    const viewport = target.viewport.clone(), scissor = target.scissor.clone(), scissorTest = target.scissorTest
    const undo = revealShaders(scene, object => {
      if (samples.length >= limit || !object.material.visible || object.isBatchedMesh) return false
      const geometry = object.geometry
      if (!geometry.attributes.position?.count || (geometry.index ?? geometry.attributes.position).count < 3) return false
      if (object.isInstancedMesh && !object.instanceMatrix.count) return false
      const state = renderer.properties.get(object.material)
      let program = state.currentProgram
      // Spire's cliff shares a material with the falling, instanced rocks.
      // Match the actual input layout before consuming the rockfall program.
      if (state.programs?.size > 1) {
        program = undefined
        const morphs = geometry.morphAttributes
        const poses = (morphs.position || morphs.normal || morphs.color)?.length ?? 0
        for (const variant of state.programs.values()) {
          if (!pending.has(variant)) continue
          if (!!variant.getAttributes().instanceMatrix !== !!object.isInstancedMesh) continue
          // Bellfort's static sails and waving pennons also share a finish.
          // Match the morph texture and weight count cached by warmShaders.
          const uniforms = variant.getUniforms().map
          if (!!uniforms.morphTargetsTexture !== !!poses) continue
          if (uniforms.morphTargetInfluences && uniforms.morphTargetInfluences.size !== poses) continue
          if (!!uniforms.morphTexture !== !!object.morphTexture) continue
          if (object.morphTexture) {
            // Via's instanced legionaries, senators and marching legs have
            // identical GL inputs. The weights live in a texture that hides
            // the pose count. Keep this family eligible across slices and
            // draw one example of each distinct layout sharing the finish.
            const key = [object.material.id, poses, !!morphs.normal, !!morphs.color, !!object.instanceColor].join()
            if (sampledMorphs.has(key)) return false
            sampledMorphs.add(key)
            samples.push(object)
            return true
          }
          program = variant
          break
        }
      }
      if (!pending.delete(program)) return false
      samples.push(object)
      return true
    })
    try {
      if (!samples.length) return
      for (const object of samples) {
        if (object.isInstancedMesh) {
          instances.set(object, object.count)
          object.count = 1
        }
        const geometry = object.geometry
        if (!ranges.has(geometry)) ranges.set(geometry, { ...geometry.drawRange })
        geometry.setDrawRange(0, 3)
      }
      // A viewport alone does not constrain WebGL's attachment clear.
      target.viewport.set(0, 0, 2, 2)
      target.scissor.copy(target.viewport)
      target.scissorTest = true
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    } finally {
      for (const [object, count] of instances) object.count = count
      for (const [geometry, range] of ranges) geometry.setDrawRange(range.start, range.count)
      undo()
      target.viewport.copy(viewport)
      target.scissor.copy(scissor)
      target.scissorTest = scissorTest
      renderer.setRenderTarget(previous)
    }
    if (samples.length < limit) return
    yield endFrame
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
    // Models that switch in at close range or on impact are detached
    // during the grid. Their textures would otherwise upload mid-race.
    const roots = new Set([scene])
    for (const root of roots) {
      yield* visitSteps(root, object => {
        if (Array.isArray(object.material)) object.material.forEach(inspect)
        else inspect(object.material)
        const spares = object.userData?.spares
        if (spares) for (const spare of spares) if (spare && !spare.parent) roots.add(spare)
      })
    }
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
