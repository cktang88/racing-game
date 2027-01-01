import { courseActionSteps } from './course-action.js'
import { driverShow } from './course-cues.js'
import { alignShadow } from './sun-grid.js'
import { addValeSteps } from './vale.js'
import { addLandmarkSteps } from './spire-landmarks.js'
import { addSpireSteps } from './spire.js'
import { addDeltaSteps } from './delta.js'
import { courseKit, courseProbe } from './course-kit.js'
import { finishBuild, visitSteps } from './build-steps.js'
import * as T from 'three'
import { addFanSteps } from './trackside.js'
import { filterShadow } from './tent-shadow.js'
import { shareSurfaceScan } from './wear.js'
import { LIDO_SUN, SPIRE_SUN, CALDERA_SUN } from './daylight.js'
import { streamProbe } from './probe.js'
import { courseStream } from './course-stream.js'
import { courseFilter } from './course-filter.js'
import { buildCourseSteps } from './coast.js'
import { addScenerySteps } from './scenery.js'
import { addCalderaSteps } from './caldera.js'
import { addQuay } from './nami-quay.js'
import { addNamiSteps } from './nami.js'
import { wetReflections } from './wet-reflections.js'
import { wetWeather } from './wet-weather.js'
import { wetMirrors } from './wet-mirrors.js'
import { sceneTime } from './scene-time.js'

export { sceneTime }

// A slow network may finish a probe after the player has opened the
// workshop. Only the visible circuit may change the scene environment.
export function setEnvironment(scene, group, map = group.probe ?? group.environment) {
  if (group.visible) scene.environment = map
  // Three.js takes intensity from the scene whenever material.envMap is null.
  // Bind the same probe explicitly so paving, standing water and steel
  // can set their own response independently of paint and scenery.
  for (const mesh of group.children) {
    const m = mesh.material
    if (
      m?.name !== 'Standing water' &&
      m?.name !== 'Wet asphalt' &&
      m?.name !== 'Asphalt' &&
      m?.name !== 'Road deck'
    )
      continue
    if (m.envMap === map) continue
    m.envMap = map
    m.needsUpdate = true
  }
}

// A room owns exactly one circuit at a time. Lifetime includes the lobby
// and rematches. All geometry and generated maps are owned by this stage.
function* unload(group) {
  group.removeFromParent()
  group.userData.retired = true
  group.courseStream?.close()
  group.promoteSky = undefined
  const assets = new Set([group.environment, group.probe, group.horizon])
  yield* visitSteps(group, obj => {
    if (obj.isInstancedMesh) assets.add(obj)
    if (obj.isSkinnedMesh) assets.add(obj.skeleton)
    if (obj.geometry) assets.add(obj.geometry)
    const list = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of list) {
      if (!mat || assets.has(mat)) continue
      assets.add(mat)
      for (const value of Object.values(mat)) if (value?.isTexture) assets.add(value)
      for (const u of Object.values(mat.uniforms ?? {})) if (u?.value?.isTexture) assets.add(u.value)
    }
  })
  let n = 0
  for (const value of assets) {
    value?.dispose?.()
    if (++n % 32 === 0) yield
  }
}

// Light placement and fog are tied to each sky's horizon. Reuse the same
// light objects across selections so the WebGPU deferred passes stay valid.
export function createStage(
  scene,
  skyLight,
  sun,
  software,
  encounters = driverShow(),
  limited = false,
  webgl = false
) {
  const filter = courseFilter(software, limited, webgl)
  let compactSky = software
  let retiring,
    active,
    group,
    time,
    animate,
    action,
    fans,
    reflections,
    weather,
    mirror,
    delayUntil = 0,
    waiting = false
  const direction = new T.Vector3()
  function* build(track, progress) {
    if (active === track) return
    // A new selection may replace a suspended builder. Detach immediately
    // and finish the same cleanup before starting another circuit.
    if (group) {
      filter.clear()
      retiring = unload(group)
      active = group = null
      scene.environment = null
    }
    if (retiring) {
      while (!retiring.next().done) yield
      retiring = null
    }
    waiting = false
    active = track
    const night = track.id === 'nami',
      desert = courseKit(track.id) === 'caldera'
    group = new T.Group()
    group.visible = false
    group.compactSky = compactSky
    group.bakeDeckShade = webgl
    group.name = track.name
    group.courseStream = courseStream(group, track.id)
    delayUntil = 0
    if (software && courseProbe(track.id)) {
      const owner = group
      waiting = true
      scene.environment = null
      streamProbe(track.id, owner.courseStream, probe => {
        if (group !== owner) return
        if (owner.probe) {
          if (!probe) return // Keep a usable starter after a failed download.
          owner.probe.image = probe.image
          owner.probe.needsUpdate = true
        } else {
          owner.probe = probe
          setEnvironment(scene, owner)
          waiting = false
        }
        // Also redraw a parked car if the fallback arrived after the deadline.
        owner.courseStream.refresh()
      })
    }
    progress?.start('road')
    time = yield* buildCourseSteps(group, software, track)
    yield
    weather = night ? wetWeather(group, track, software) : null
    if (night) yield
    reflections = night ? wetReflections(group, track, software) : null
    yield
    progress?.start('scenery')
    if (track.id === 'delta') animate = yield* addDeltaSteps(group, track, software)
    else if (track.id === 'spire') {
      const mountain = yield* addSpireSteps(group, track, software)
      const landmarks = yield* addLandmarkSteps(group, track, software)
      animate = (...args) => { mountain(...args); landmarks?.(...args) }
    }
    else if (track.id === 'vale') animate = yield* addValeSteps(group, track, software)
    else animate = yield* night
      ? addNamiSteps(group, track, reflections.source)
      : (desert ? addCalderaSteps : addScenerySteps)(group, track, software)
    yield
    if (night) addQuay(group)
    yield
    progress?.start('cast')
    action = yield* courseActionSteps(group, track, software)
    yield
    fans = yield* addFanSteps(group, track)
    yield
    mirror = night ? wetMirrors(group, track) : null
    group.visible = true
    if (!waiting) setEnvironment(scene, group)
    scene.environmentIntensity = group.environmentIntensity
    if (scene.fog) {
      scene.fog.color.copy(group.fog.color)
      scene.fog.density = group.fog.density
    } else scene.fog = group.fog
    const filtered = new Set()
    yield* visitSteps(group, o => {
      if (o.material && !filtered.has(o.material)) {
        filtered.add(o.material)
        shareSurfaceScan(o.material)
        filter.add(o.material)
      }
      if (o.receiveShadow) filterShadow(o.material)
    })
    scene.add(group)
    skyLight.color.setHex(night ? 0xb2c9ef : desert ? 0xbbd6ff : 0xd0e5ff)
    skyLight.groundColor.setHex(night ? 0x685f6d : desert ? 0xb88c72 : 0xae9885)
    skyLight.intensity = night ? 1.21 : desert ? 1.04 : 0.66
    sun.color.setHex(night ? 0xd8e4ff : desert ? 0xfff1de : 0xffebd2)
    sun.intensity = night ? 1.08 : desert ? 4.22 : 4.56
    if (track.id === 'spire') {
      sun.color.setHex(0xffba7f)
      sun.intensity = 4.38
      skyLight.color.setHex(0xbad2e7)
      skyLight.groundColor.setHex(0xab9185)
      skyLight.intensity = 0.96
    } else if (track.id === 'delta') {
      sun.color.setHex(0xffe7c7)
      skyLight.groundColor.setHex(0xb69c83)
    } else if (track.id === 'vale') {
      sun.color.setHex(0xffefdd)
      skyLight.color.setHex(0xc9dcf5)
      skyLight.groundColor.setHex(0x9c907b)
    }
    sun.userData.shafts = night ? 0.05 : 1
    if (night) direction.set(-32, 42, -28)
    else if (track.id === 'spire') direction.fromArray(SPIRE_SUN)
    else if (desert) direction.fromArray(CALDERA_SUN)
    else direction.fromArray(LIDO_SUN)
  }
  function update(dt, focus, camera, race, me, scale = 1, calm = false, sunMap = false) {
    const ages = race && !calm ? encounters(active, me, time.value) : null
    const atRail =
      race?.replay &&
      race.watchScene?.kind === 'joust' &&
      ages &&
      group.userData.listsCamera?.(camera, focus, ages, race.watchScene.key)
    group.userData.deckOcclusion.update(camera, race && !sunMap && scale < 0.9 ? me?.s : null)
    const quiet = calm || (!!race && !ages)
    animate?.(time.value, dt, camera, scale, sunMap, !!ages, me, ages)
    action(time.value, race ? me : null, camera, scale, quiet, ages)
    fans(time.value, camera, scale, quiet, sunMap)
    const view = group.userData.cullRoad(camera, sunMap, scale)
    group.userData.signals(race?.gridTicks, camera, time.value, me, race?.time, calm, view, sunMap)
    group.userData.gravel?.(camera, view, sunMap)
    group.userData.runway(time.value, calm)
    if (race && sunMap && sun.castShadow) alignShadow(sun, focus, direction)
    else {
      sun.target.position.copy(focus)
      sun.position.copy(direction).add(focus)
    }
    if (reflections) {
      reflections.update(camera, race, me, scale)
      weather.update(time.value, camera, race, me, scale, calm)
      mirror(time.value, camera, me, scale, race?.cars)
      const garage = !race && camera
      skyLight.intensity = garage ? 1.93 : 1.21
      sun.intensity = garage ? 2.14 : 1.08
      if (garage) {
        sun.position.subVectors(camera.position, focus).multiplyScalar(5)
        sun.position.y += 25
        sun.position.add(focus)
      }
    }
    return atRail
  }
  return {
    build,
    select(track) {
      finishBuild(build(track))
    },
    graphics(quality) {
      filter.graphics(quality)
      compactSky = quality === 'speed' || (quality === 'auto' && software)
      if (!compactSky) group?.promoteSky?.()
    },
    update,
    hide(value) {
      if (!group || group.visible === !value) return
      group.visible = !value
      if (!value && !waiting) setEnvironment(scene, group)
    },
    reserveSigns(camera, occupied, width, height) {
      group.userData.reserveSigns(camera, occupied, width, height)
    },
    get pending() {
      if (!delayUntil) delayUntil = performance.now() + 3200
      return (group.courseStream.pending || waiting) && performance.now() < delayUntil
    },
    get lightingPending() {
      return waiting && (!delayUntil || performance.now() < delayUntil)
    },
    get detailPending() {
      return group?.courseStream?.detailPending ?? false
    },
    get fraction() {
      return group?.courseStream?.fraction ?? 0
    },
    get revision() {
      if (!group?.environment) return 0
      return (
        (group.environment.version << 1) +
        (group.horizon?.image ? 4 : 0) +
        (group.userData.sceneryRevision || 0) * 8
      )
    },
    tick(race, dt) {
      time.value = sceneTime(race, time.value, dt)
      return time.value
    }
  }
}
