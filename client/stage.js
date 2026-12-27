import * as T from 'three'
import { readProbe } from './probe.js'
import { buildCourse } from './coast.js'
import { addScenery } from './scenery.js'
import { addCaldera } from './caldera.js'
import { addNami } from './nami.js'

// A room owns exactly one circuit at a time. Lifetime includes the lobby
// and rematches. All geometry and generated maps are owned by this stage.
function unload(group) {
  const assets = new Set([group.environment, group.probe])
  group.traverse(obj => {
    if (obj.isInstancedMesh) assets.add(obj)
    if (obj.geometry) assets.add(obj.geometry)
    const list = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of list) {
      if (!mat || assets.has(mat)) continue
      assets.add(mat)
      for (const value of Object.values(mat)) if (value?.isTexture) assets.add(value)
      for (const u of Object.values(mat.uniforms ?? {})) if (u?.value?.isTexture) assets.add(u.value)
    }
  })
  group.removeFromParent()
  for (const value of assets) value?.dispose?.()
}

// Light placement and fog are tied to each sky's horizon. Reuse the same
// light objects across selections so the WebGPU deferred passes stay valid.
export function createStage(scene, skyLight, sun, software) {
  let active,
    group,
    time,
    animate,
    delayUntil = 0,
    waiting = false
  const direction = new T.Vector3()
  function select(track) {
    if (active === track) return
    if (group) unload(group)
    active = track
    const night = track.id === 'nami',
      desert = track.id === 'caldera'
    group = new T.Group()
    group.name = track.name
    if (software) {
      const owner = group
      waiting = true
      delayUntil = 0
      scene.environment = null
      readProbe(track.id)
        .then(probe => {
          if (group !== owner) {
            probe.dispose()
            return
          }
          owner.probe = scene.environment = probe
          waiting = false
        })
        .catch(() => {
          if (group !== owner) return
          scene.environment = group.environment
          waiting = false
        })
    }
    time = buildCourse(group, software, track)
    animate = { lido: addScenery, caldera: addCaldera, nami: addNami }[track.id](group, track)
    if (!software) scene.environment = group.environment
    scene.environmentIntensity = group.environmentIntensity
    if (scene.fog) {
      scene.fog.color.copy(group.fog.color)
      scene.fog.density = group.fog.density
    } else scene.fog = group.fog
    scene.add(group)
    skyLight.color.setHex(night ? 0x8fbaff : desert ? 0xffeee0 : 0xeeffff)
    skyLight.groundColor.setHex(night ? 0x725886 : desert ? 0xb27c67 : 0xd0bfaa)
    skyLight.intensity = night ? 1.49 : desert ? 1.63 : 1.65
    sun.color.setHex(night ? 0xc6daff : desert ? 0xffd2a3 : 0xfff7e8)
    sun.intensity = night ? 1.27 : desert ? 2.45 : 2.18
    sun.userData.shafts = night ? 0.05 : 1
    if (night) direction.set(-32, 42, -28)
    else if (desert) direction.set(-32, 24, -28)
    else direction.set(-28, 48, 26)
  }
  function update(dt, focus) {
    time.value += dt
    animate?.(time.value, dt)
    sun.target.position.copy(focus)
    sun.position.copy(direction).add(focus)
  }
  return {
    select,
    update,
    get pending() {
      if (!delayUntil) delayUntil = performance.now() + 3200
      return software && (waiting || !group.environment.image) && performance.now() < delayUntil
    },
    get revision() {
      return (group.environment.version << 1) + (group.probe ? 1 : 0)
    },
    get elapsed() {
      return time.value
    }
  }
}
