import * as T from 'three'
import { finishBuild } from './build-steps.js'
import { fabrication, typography } from './garage-kit.js'
import { benches, equipment } from './garage-benches.js'
import { shell } from './garage-shell.js'
import { readProbe } from './probe.js'
import { bayCamera } from './bay-camera.js'
import { filterShadow } from './tent-shadow.js'

export function workshop(group, loaded, target) {
  return finishBuild(workshopSteps(group, loaded, target))
}

export function* workshopSteps(group, loaded, target) {
  const kit = fabrication(group, loaded)
  // A cached image can finish before later sections request their maps.
  // Keep the manager open until all requests have been registered.
  const manager = kit.loader.manager
  manager.itemStart('workshop')
  yield
  const signs = typography(kit)
  yield
  const pad = yield* shell(group, kit, signs, target)
  yield* benches(kit, signs)
  yield* equipment(kit, signs)
  manager.itemEnd('workshop')
  yield* kit.flush()
  group.name = 'Pit 03'
  return pad
}

export function studioLighting(sky, sun) {
  sky.color.setHex(0xe1f0ff)
  sky.groundColor.setHex(0xcbbbad)
  sky.intensity = 0.72
  sun.color.setHex(0xffefda)
  sun.intensity = 2.84
  sun.position.set(-7, 14, 4)
  sun.target.position.set(0, 0, 0)
  sun.userData.shafts = 0
}

export function bayLights(group) {
  const rim = new T.DirectionalLight(0xbadfff, 1.7)
  rim.position.set(7, 6, -7)
  group.add(rim, rim.target)
  for (const x of [-1, 1]) {
    const light = new T.PointLight(x === -1 ? 0xff5324 : 0xa2d8ff, 7.6, 5.8)
    light.position.set(x * 5.6, 2.31, -7.432)
    group.add(light)
  }
}

// Mirrored body panels have opposite winding. Three lights both faces,
// but vertex normal bias would push one half into its own shadow. A fixed
// eight-metre studio view can resolve the tyres with a small depth offset.
export function focusStudioShadow(shadow) {
  const { camera, bias, normalBias } = shadow
  const zoom = camera.zoom
  camera.zoom = (camera.right - camera.left) / 8
  camera.updateProjectionMatrix()
  shadow.normalBias = 0
  shadow.bias = -0.005 / (camera.far - camera.near)
  return () => {
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    shadow.bias = bias
    shadow.normalBias = normalBias
  }
}

function saveLighting(scene, sky, sun) {
  const restoreShadow = focusStudioShadow(sun.shadow)
  const ambient = sky.clone()
  const tint = sun.color.clone(),
    energy = sun.intensity,
    shafts = sun.userData.shafts
  const fog = scene.fog
  const texture = scene.environment,
    gain = scene.environmentIntensity
  return () => {
    restoreShadow()
    sky.color.copy(ambient.color)
    sky.groundColor.copy(ambient.groundColor)
    sky.intensity = ambient.intensity
    sun.color.copy(tint)
    sun.intensity = energy
    sun.userData.shafts = shafts
    scene.fog = fog
    scene.environment = texture
    scene.environmentIntensity = gain
  }
}

// A mirrored pass reacts to the actual finish, wheels and aero. Reuse the
// previous frame whenever the car, lens and workshop lighting are unchanged.
function mirrorPass(renderer, gpu, scene, software) {
  const reflected = new T.PerspectiveCamera()
  const target = new T.RenderTarget(640, 384, {
    type: T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter
  })
  target.texture.name = 'Pit floor reflection'
  let frame
  const size = new T.Vector2()
  function draw(camera, floor, car, key) {
    renderer.getDrawingBufferSize(size)
    const w = Math.max(64, Math.round(Math.min(software ? 512 : 896, size.x * 0.54)))
    const h = Math.max(64, Math.round(Math.min(software ? 384 : 720, size.y * 0.54)))
    const next = key + '/' + w + '/' + h
    if (next === frame) return
    frame = next
    target.setSize(w, h)
    reflected.copy(camera, false)
    reflected.position.y *= -1
    reflected.quaternion.x *= -1
    reflected.quaternion.z *= -1
    if (reflected.view?.enabled)
      reflected.view.offsetY = reflected.view.fullHeight - reflected.view.height - reflected.view.offsetY
    reflected.updateProjectionMatrix()
    reflected.updateMatrixWorld()
    const prev = renderer.getRenderTarget()
    const shadow = car.userData.shadow
    const cast = renderer.shadowMap.autoUpdate
    const contact = shadow.visible
    try {
      shadow.visible = false
      floor.visible = false
      renderer.shadowMap.autoUpdate = false
      if (gpu) scene.traverse(gpu.prepare)
      renderer.setRenderTarget(target)
      renderer.render(scene, reflected)
    } finally {
      renderer.setRenderTarget(prev)
      renderer.shadowMap.autoUpdate = cast
      shadow.visible = contact
      floor.visible = true
    }
  }
  return { target, draw }
}

export function createStudio({ advance, renderer, gpu, scene, sky, sun, software, refresh, size }) {
  const aim = bayCamera()
  const group = new T.Group()
  const mirror = mirrorPass(renderer, gpu, scene, software)
  let restore,
    probe,
    revision = 0
  let pending = 2
  const cutoff = performance.now() + 4000
  const ready = () => {
    revision++
    pending--
    refresh()
  }
  let floor
  function* fitOut() {
    floor = yield* workshopSteps(group, ready, mirror.target)
    filterShadow(floor.material)
    bayLights(group)
  }
  const build = fitOut()
  if (!advance) finishBuild(build)
  readProbe('garage')
    .then(map => {
      probe = map
    })
    .catch(() => {})
    .finally(ready)
  function hide() {
    if (!restore) return
    group.removeFromParent()
    restore()
    restore = null
  }
  function draw(camera, car, controls, dt, reduced) {
    const fresh = !restore
    if (fresh) {
      restore = saveLighting(scene, sky, sun)
      scene.add(group)
      scene.fog = new T.FogExp2(0x354853, 0.011)
      studioLighting(sky, sun)
    }
    if (probe) {
      scene.environment = probe
      scene.environmentIntensity = 2.69
    }
    car.position.set(0, 0.002, 0)
    car.rotation.set(0, 0, 0)
    car.visible = true
    car.userData.update(dt, 0, 0, false, false)
    const { moving, far } = aim(
      camera,
      car,
      controls,
      size.width,
      size.height,
      dt,
      fresh || software || reduced || controls.direct
    )
    if (moving) refresh()
    const key = [
      car.id,
      car.userData.coat,
      ...camera.matrixWorld.elements,
      ...camera.projectionMatrix.elements,
      revision
    ].join('/')
    mirror.draw(camera, floor, car, key)
    return far
  }
  return {
    hide,
    draw,
    get building() {
      return !floor
    },
    get loadingStatus() {
      if (!floor) return ['Building garage', 43]
      if (pending > 0) return ['Loading reflections', 52 + (2 - pending) * 12]
      return ['Rendering car', 84]
    },
    ready() {
      if (!floor) {
        advance(build)
        return false
      }
      return pending <= 0 || performance.now() >= cutoff
    },
    get probe() {
      return probe ?? null
    }
  }
}
