import { raceDisplay } from './race-display.js'
import { gridWarmer, warmShaders } from './warm-grid.js'
import { inWorker } from './paint-source.js'
import { advanceBuild, finishBuild } from './build-steps.js'
import { buildProgress, shaderStatus } from './load-progress.js'
import { shieldFactory } from './shield.js'
import { alignToRoad } from './road-pose.js'
import { filterShadow } from './tent-shadow.js'
import { carSun } from './car-sun.js'
import { roadLight } from './road-light.js'
import { renderCost } from './render-cost.js'
import { frameBudget } from './frame-budget.js'
import { lens } from './lens.js'
import { createFilm } from './film.js'
import { tireEffects } from './effects.js'
import { suspension, solveChassis, wheelMotion } from '../shared/vehicle.js'
import { bumpStops } from './body-travel.js'
import * as T from 'three'
import { trackFor } from '../shared/track.js'
import { onCourse, trafficLaps, inPlay } from './run-out.js'
import { collectibleStand } from './collectibles.js'
import { createCar } from './car.js'
import { traffic } from './traffic.js'
import { tracksideCar, focusTraffic } from './trackside-car.js'
import { rivalQueue } from './rival-queue.js'
import { bodyId } from './coachwork.js'
import { MODELS } from '../shared/models.js'
import { RIVALS } from '../shared/rivals.js'
import { stillPlate } from './still.js'
import { carPortrait } from './car-portrait.js'
import { aimPaddock, arrival, paddockSpots } from './paddock-camera.js'
import { createStudio } from './showroom.js'
import { chaseCamera } from './chase-camera.js'
import { createStage } from './stage.js'
import { weaponSteps } from './weapon-effects.js'
import { propSteps } from './obstacles.js'
import { texture } from './textures.js'

const PI = Math.PI
const here = (mesh, p, h = 0) => mesh.position.set(p.x, p.y + h, p.z)
function makeCar(c, detailed) {
  const { color, power, chassis, aero, finishStyle, livery, decal } = c
  const model = createCar(color, detailed, c.model ?? power, chassis, aero, finishStyle, livery, decal, c)
  model.traverse(o => {
    if (o.isMesh && !o.material.transparent) {
      // Decals and vinyl sit on a solid panel. Let the panel write depth just
      // once. The shadow pass also has no ink uniforms for a cutout wrap.
      // Prime depth with the cars before expensive road and scenery
      // fragments. Keep vinyl after the underlying panels.
      o.renderOrder = o.material.polygonOffset ? -8 : -9
      o.castShadow = !o.material.polygonOffset
      o.receiveShadow = true
      filterShadow(o.material)
    }
  })
  const data = model.userData
  data.chassis = suspension()
  for (const wheel of data.wheels || []) {
    wheel.userData.radius = wheel.position.y
    wheel.userData.angle = 0
  }
  return model
}

function animateChassis(model, c, p, dt) {
  const { chassis, cabin, wheels, rideHeight } = model.userData
  if (!cabin) return
  solveChassis(chassis, c, p.curvature, dt)
  bumpStops(chassis, c)
  cabin.rotation.set(chassis.pitch, 0, chassis.roll)
  const hover = c.chassis === 'hover'
  cabin.position.y = (hover ? cabin.position.y : rideHeight) + chassis.heave
  for (const wheel of wheels) {
    const { radius } = wheel.userData
    const { x, z } = wheel.position
    const { steering, omega, travel } = wheelMotion(chassis, c, x, z, radius)
    wheel.userData.omega = omega
    wheel.userData.angle = (wheel.userData.angle - dt * omega) % (2 * PI)
    wheel.rotation.x = wheel.userData.angle
    wheel.rotation.y = -steering
    wheel.position.y = radius + travel
  }
  model.userData.updateLinkage?.()
}

export const gridReady = Symbol('gridReady')

export function createWorld(canvas, gpu, incremental = false, encounters, display = raceDisplay()) {
  let track = trackFor('lido')
  const sample = (s, x, route) => track.sample(s, x, route)
  const signedGap = d => track.gap(d)
  const renderer =
    gpu?.renderer || new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const gl = gpu ? null : renderer.getContext()
  const warmGrid = gridWarmer(renderer)
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const gpuName = gpu ? gpu.name : info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
  const software = !gpu && /SwiftShader|llvmpipe|Software Rasterizer/i.test(gpuName)
  const optics = lens()
  const photograph = stillPlate(renderer, software)
  const film = gpu ? null : createFilm(renderer, software)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 1, 0.12, 720)
  const sun = new T.DirectionalLight(0xfff7e8, 2.18)
  const skyLight = new T.HemisphereLight()
  scene.add(skyLight, sun, sun.target)
  sun.castShadow = !software
  // Layer one retains off-camera casters in the local sun map.
  sun.shadow.camera.layers.enable(1)
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 0.95
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 4, far: 120 })
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00012
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.enabled = !software
  const stage = createStage(scene, skyLight, sun, software, encounters, display.size.limited, !!gl)
  const paintLight = roadLight(() => {
    invalid = true
  })
  let hazards, weapons
  let studio
  const controls = { view: 'hero', zoom: 1, lift: 0, angle: 0 }
  let progress = 0
  let course, building, menuUploads, workload
  function select(id) {
    if (id !== track.id) {
      progress = 0
      studio?.hide()
    }
    track = trackFor(id)
    invalid = true
  }
  function loadCourse() {
    if (course === track && !building) return true
    studio?.hide()
    if (course !== track) {
      course = track
      workload = buildProgress(track.id)
      building = stage.build(track, workload)
      menuUploads = null
      paintLight.select(track)
    }
    if (incremental) {
      if (!advanceBuild(building, workload)) return false
    } else finishBuild(building)
    building = null
    if (incremental) menuUploads = warmGrid(scene)
    invalid = true
    return !incremental
  }
  const game = new T.Group()
  scene.add(game)
  const { size, instruments } = display
  const { handheld } = size
  const particles = tireEffects(scene, software || handheld, software)
  const projectSun = carSun(scene, sun, skyLight)
  let parked

  const pack = traffic()
  const approach = traffic(undefined, true)
  const queue = rivalQueue()
  let generation = 0
  let prepared = false
  // Prepare the usual grid outside the workshop. Requests for duplicate
  // body types, the local driver and later rematches share one cache.
  function prepare() {
    if (prepared) return
    prepared = true
    pack.prepare()
    approach.prepare()
    for (const full of [false, true]) for (const c of RIVALS) queue(bodyId(c.model, c.chassis), c.chassis === 'trike', full)
  }
  // Software drawing blocks its own thread and already fences each frame.
  const cost = software ? null : renderCost({ gl, device: gpu?.renderer.backend.device })
  const budget = frameBudget(software, handheld, size.limited)
  let quality = 'auto',
    chaseView = 'chase',
    calm = false
  let resolution = 1,
    scale = 1,
    driving = false,
    invalid = true,
    lastEdit,
    lastMap
  let bufferWidth, bufferHeight, bufferRatio
  let fraction = 1,
    lean = false
  function resize() {
    invalid = true
    const { width: w, height: h } = size
    camera.aspect = w / h
    const ratio = budget.output(size, driving)
    // Snap a negligible enlargement to a direct draw.
    fraction = budget.ratio(size, driving) / ratio
    if (fraction > 0.97) fraction = 1
    if (w === bufferWidth && h === bufferHeight && ratio === bufferRatio) return
    renderer.setDrawingBufferSize(w, h, ratio)
    bufferWidth = w
    bufferHeight = h
    bufferRatio = ratio
  }
  resize()
  display.onResize(resize)
  const focus = new T.Vector3()
  const chase = chaseCamera(camera, focus)
  let stands
  const bubble = new T.SphereGeometry(1, 48, 32)
  const addShield = shieldFactory(bubble)
  const phase = new T.MeshBasicMaterial({
    map: texture(512, 256, ctx => {
      for (let row = 0; row < 24; row++) {
        const y = 12 + 10 * row,
          dy = Math.abs(y - 128)
        const alpha = Math.max(0.0, 0.68 - dy * 0.0064)
        for (let i = -1; i < 8; i++) {
          const x = i * 64 + 29 * Math.cos((row * Math.PI) / 6)
          const strip = ctx.createLinearGradient(x, y, x + 60, y)
          strip.addColorStop(0, 'rgba(59,80,255,0)')
          strip.addColorStop(0.75, `rgba(78,132,255,${alpha})`)
          strip.addColorStop(1, `rgba(162,233,255,${alpha})`)
          ctx.fillStyle = strip
          ctx.fillRect(x, y, 60, row % 4 ? 1.35 : 3.3)
        }
      }
    }),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending
  })
  phase.forceSinglePass = true
  let showcase,
    signature,
    selection,
    cars = [],
    pickups = [],
    labels = []
  let pendingDraw = null,
    gpuPending = false
  function adapt(next, force = false) {
    if (next === resolution && lean === budget.lean && !force) return
    resolution = next
    lean = budget.lean
    scale = budget.detail(driving)
    renderer.shadowMap.enabled = budget.shadows(driving)
    // WebGL resizes the existing sun map on the next shadow pass.
    // WebGPU bakes the filter footprint into its graph at compile time.
    if (gl) {
      // WebGLLights keys its uniforms by the number of shadow casters.
      // Drop the old menu sampler when racing with projected car shadows.
      sun.castShadow = renderer.shadowMap.enabled
      const size = budget.shadowSize(driving)
      sun.shadow.mapSize.set(size, size)
    }
    gpu?.adapt(scale)
    // Software starts at the readability floor. Keep changing scenery
    // detail without reallocating an identical drawing buffer each time.
    if (!software || force) resize()
  }
  function configure(options) {
    stage.graphics(options.quality)
    chaseView = options.camera
    calm = options.reducedMotion
    if (quality !== options.quality) {
      quality = options.quality
      adapt(budget.reset(quality), true)
    }
    invalid = true
  }
  // Hold one resolution tier while the benchmark measures it.
  function pin(tier) {
    adapt(budget.pin(tier), true)
    invalid = true
  }
  function customize(driver) {
    select(driver.track)
    // Body colour and driver name do not affect geometry, vinyl masks or trim.
    const next = [
      driver.model ?? driver.power,
      driver.chassis,
      driver.aero,
      driver.finishStyle,
      driver.livery,
      driver.decal,
      driver.accent,
      driver.wheelStyle,
      driver.rims
    ].join('/')
    if (showcase && signature === next) {
      selection = null
      filterShadow(showcase.userData.setDriverName?.(driver.name))
      showcase.userData.setColor(driver.color)
      showcase.userData.coat = driver.color
      return
    }
    // Build the expensive shell and ambient occlusion in the same worker as
    // the grid. A new edit replaces the pending selection; old completions
    // may warm the cache but can never install a stale car.
    if (selection?.signature === next) {
      selection.driver.color = driver.color
      selection.driver.name = driver.name
      return
    }
    const job = { driver: { ...driver }, signature: next, ready: false, until: performance.now() + 2500 }
    selection = job
    if (!incremental) return fitSelection()
    const model = driver.model ?? driver.power
    job.pending = new Promise(resolve => queue(bodyId(MODELS.includes(model) ? model : 'pack', driver.chassis), driver.chassis === 'trike', true, () => {
      // On worker failure makeCar falls back to local generation.
      job.ready = true
      resolve()
    }))
  }
  function fitSelection() {
    const { driver } = selection
    signature = selection.signature
    selection = null
    if (showcase) {
      scene.remove(showcase)
      showcase.userData.dispose()
    }
    invalid = true
    showcase = makeCar({ ...driver, studio: true }, true)
    parked = { model: driver.model ?? driver.power, chassis: driver.chassis }
    scene.add(showcase)
  }
  let uploads, compiling, primed, primeAfterGrid, mattePanel
  let warmSun = null
  let renderTick = 0
  let assembling,
    details = 0,
    detailDeadline
  let warming, checkingGrid, uploadedRevision, uploadedDetails
  // Late bodywork or full scans can replace an image while the first
  // upload pass or a pipeline build is in flight. One recheck per phase
  // bounds the wait even on a network delivering one file at a time.
  const changedImages = () => uploadedRevision !== stage.revision || uploadedDetails !== details
  function* uploadGrid() {
    uploadedRevision = stage.revision
    uploadedDetails = details
    yield* warmGrid(scene)
    if (changedImages()) {
      uploadedRevision = stage.revision
      uploadedDetails = details
      yield* warmGrid(scene)
    }
  }
  function startShaders(afterGrid) {
    const job = (warming = {})
    let previous, lastSent = -Infinity
    function report(label, done, total) {
      if (warming !== job) return
      job.status = shaderStatus(afterGrid, label, done, total)
      // A native compile can block the next worker frame. Publish the
      // stage first and coalesce bursts of pipeline completion callbacks.
      const now = performance.now()
      if (previous !== label || now - lastSent >= 60 || (total > 0 && done === total)) {
        lastSent = now
        previous = label
        display.presenting?.()
      }
    }
    // Software GL has already drawn the grid here. Only programs first
    // linked for hidden effects or detached car parts need a trial draw.
    if (software && inWorker && !renderer.shadowMap.enabled) job.linked = new Set(renderer.info.programs)
    report('Compiling shaders')
    const ready = gpu
      ? gpu.compile(scene, camera, optics, quality === 'auto', () => warming === job, report)
      : film.compile(scene, camera, sun, budget.shadows(true), {
          parallel: !software && renderer.extensions.has('KHR_parallel_shader_compile'),
          upscaling: budget.canUpscale(),
          worker: inWorker,
          mattePanel,
          report
        })
    return primeShaders(ready, report, gpu ? () => lastSent : undefined)
  }
  function* primeShaders(ready, report, lastProgress) {
    // Program lookups only exist on WebGL. WebGPU has more to build.
    primed = yield* warmShaders(
      renderer, ready, inWorker && !gpu, undefined, gpu ? 15000 : 2200, report, lastProgress
    )
    if (primed && warming.linked) yield* film.prepareEffects(scene, camera, warming.linked, report)
    if (changedImages()) {
      report('Updating textures')
      yield* warmGrid(scene)
    }
    warming = null
  }
  function setup(race, id, wait = false) {
    warmSun = null
    renderTick = 0
    select(race.track)
    if (!incremental) loadCourse()
    prepare()
    generation++
    details = 0
    compiling = null
    primed = false
    warming = null
    checkingGrid = false
    uploadedRevision = uploadedDetails = undefined
    primeAfterGrid = false
    mattePanel = null
    uploads = wait ? uploadGrid() : null
    assembling = assemble(race, id, generation)
    if (!wait) {
      finishBuild(assembling)
      assembling = null
    }
  }
  function loadGrid() {
    if (!advanceBuild(assembling)) return false
    assembling = null
    return !incremental
  }
  function* assemble(race, id, grid) {
    onboard = null
    stands ??= collectibleStand()
    yield
    hazards?.dispose()
    weapons?.dispose()
    hazards = weapons = null
    game.clear()
    yield
    weapons = yield* weaponSteps(game, track)
    yield
    hazards = yield* propSteps(game, track, race.obstacles)
    yield
    particles.reset()
    display.grid(race.cars)
    for (const car of cars) car.userData.dispose()
    labels = []
    cars = []
    for (const c of race.cars) {
      yield
      const compact = makeCar(c, false)
      pack.bind(compact)
      const model = tracksideCar(compact)
      // A superseding setup must release this car's plates and decals
      // even when interrupted before fitting its detailed body.
      cars.push(model)
      yield
      function equip() {
        if (grid !== generation) return
        const detail = makeCar(c, true)
        approach.bind(detail)
        model.userData.equip(detail)
        // A rival's close body stays detached on the grid. Matte alone
        // adds pigment and normal maps to the standard paint shader.
        if (software && inWorker && !mattePanel && c.id !== id && c.finishStyle === 'matte') {
          const { cabin, polished } = detail.userData
          mattePanel = cabin.children.find(mesh => mesh.material === polished[0])
        }
        // Invalidate the probe binding and a paused replay. If the
        // callback was synchronous, setup has not installed this grid yet.
        if (model.parent === game) {
          cars = cars.slice()
          invalid = true
        }
      }
      if (c.id === id) equip()
      else {
        details++
        queue(bodyId(c.model ?? c.power, c.chassis), c.chassis === 'trike', true, () => {
          if (grid !== generation) return
          details--
          equip()
        })
      }
      addShield(model)
      const veil = new T.Mesh(bubble, phase)
      veil.scale.set(1.48, 1.27, 2.79)
      veil.position.y = 0.72 + model.userData.rideHeight
      veil.visible = false
      model.userData.veil = veil
      model.add(veil)
      labels.push({ visible: false })
      game.add(model)
    }
    yield
    detailDeadline = performance.now() + 1600
    pickups = []
    for (const p of race.pickups) {
      yield
      const container = stands.create(p, sample(p.s, p.x))
      game.add(container)
      pickups.push(container)
    }
    chase.reset()
  }

  function paddock(dt) {
    progress = arrival(progress, dt, software || calm || quality === 'speed')
    game.visible = false
    showcase.visible = true
    const spot = paddockSpots[track.id]
    parked.s = spot.s
    parked.x = spot.lane
    const p = sample(spot.s, spot.lane)
    here(showcase, p, 0.03)
    showcase.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
    showcase.userData.update(dt, 0, 0, false, false)
    aimPaddock(camera, showcase, spot, progress, size.width, size.height)
    focus.set(p.x, p.y, p.z)
  }

  const temp = new T.Vector3()
  let onboard
  function drive(race, me, t, dt) {
    const { width: innerWidth, height: innerHeight } = size
    if (onboard !== me.id) {
      onboard = me.id
      for (const car of cars) car.userData.resetDetail()
      for (const obj of pickups) stands.reset(obj)
      particles.reset()
      chase.reset()
    }
    game.visible = true
    if (showcase) showcase.visible = false
    chase.aim(
      track,
      me,
      dt,
      race.time,
      race.gridTicks ?? (me.s < 0 ? -180 : null),
      calm,
      chaseView,
      race.cars
    )
    // Leave room above the replay timeline for the tyres and exhaust.
    // Chase clears the offset before the next shot. Keep tall phones'
    // existing headroom and reserve more of a shallow landscape view.
    if (race.replay) {
      const inset = T.MathUtils.clamp(68 / innerHeight, 0.066, 0.139)
      const lift = T.MathUtils.smoothstep(camera.aspect, 0.7, 1.35) * inset
      if (lift) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * lift, innerWidth, innerHeight)
    }
    phase.map.offset.x = (-0.48 * t) % 1
    hazards.update(dt, race.obstacles, me, camera.position, race.gateTime ?? race.time)
    // Give each collectible first claim on its screen space. Nearby rivals
    // get the remaining slots ahead of cars farther down the road.
    const occupied = [],
      candidates = []
    for (const p of race.pickups) {
      const obj = pickups[p.id]
      const d = signedGap(p.s - me.s)
      obj.visible = inPlay(me, track, d)
      if (!obj.visible) {
        if (obj.userData.emptySince != null || obj.userData.passed) stands.reset(obj)
        continue
      }
      const size = stands.update(obj, p, t, d, camera.fov, scale)
      if (!size || d > 90) continue
      temp.copy(obj.position)
      temp.y += obj.children[0].position.y
      temp.applyMatrix4(camera.matrixWorldInverse)
      if (temp.z >= 0) continue
      const r = (0.598 * innerHeight * size * camera.projectionMatrix.elements[5]) / -temp.z
      temp.applyMatrix4(camera.projectionMatrix)
      occupied.push({ x: (temp.x + 1) * innerWidth * 0.5, y: (1 - temp.y) * innerHeight * 0.5, w: r, h: r })
    }
    optics.focusDevices(pickups, camera)
    const focalLength = 0.5 * canvas.height * camera.projectionMatrix.elements[5]
    for (let i = 0; i < cars.length; i++) {
      const c = race.cars[i],
        model = cars[i]
      const gap = signedGap(c.s - me.s)
      labels[i].visible = false
      model.visible = gap > -20 && gap < 210 && onCourse(c, me, track)
      if (!model.visible) continue
      const p = sample(c.s, c.x, c.route)
      if (chase.obscures(p, c, gap)) {
        model.visible = false
        continue
      }
      alignToRoad(model, c, p, track, dt)
      model.userData.sample = p
      model.userData.gap = gap
    }
    focusTraffic(cars, cars[race.cars.indexOf(me)], camera, focalLength, quality, scale)
    for (let i = 0; i < cars.length; i++) {
      const model = cars[i]
      if (!model.visible) continue
      const c = race.cars[i],
        label = labels[i]
      const gap = model.userData.gap
      const mine = me.id === c.id
      const p = model.userData.sample
      model.userData.update(dt, c.v, c.steer, c.boosting, c.braking)
      animateChassis(model, c, p, dt)
      model.userData.screenWheels?.(camera.position, renderer.shadowMap.enabled)
      particles.tick(c, model, dt, calm)
      model.userData.field.visible = c.shield > 0
      model.userData.veil.visible = c.phase > 0
      if (mine) {
        // At the top of a jump we can be entirely above another car.
        // Project our own silhouette so a name cannot cover the windscreen.
        temp.copy(model.position)
        temp.y += 0.8 + model.userData.rideHeight
        temp.applyMatrix4(camera.matrixWorldInverse)
        const u = (0.5 * innerHeight * camera.projectionMatrix.elements[5]) / Math.max(1, -temp.z - 1.4)
        temp.applyMatrix4(camera.projectionMatrix)
        occupied.push({
          x: (temp.x + 1) * innerWidth * 0.5,
          y: (1 - temp.y) * innerHeight * 0.5,
          w: u * 1.2,
          h: u * 0.96
        })
      }
      if (!mine && gap > 1 && gap < 56 && display.showNames) {
        temp.copy(model.position)
        temp.y += 2.05
        temp.project(camera)
        const x = (temp.x + 1) * innerWidth * 0.5,
          y = (1 - temp.y) * innerHeight * 0.5 - 22
        if (temp.z > 1 || y < 55 || y > innerHeight * 0.72 || x < 0 || x > innerWidth) continue
        candidates.push({ x, y, gap, label, name: c.name, laps: trafficLaps(c, me, track, gap) })
      }
    }
    if (candidates.length) {
      occupied.push(...instruments)
      stage.reserveSigns(camera, occupied, innerWidth, innerHeight)
    }
    candidates.sort((a, b) => a.gap - b.gap)
    for (const { x, y, gap, label, name, laps } of candidates) {
      const w = Math.min(70, 14 + name.length * 4.6) + (laps ? 23 : 0)
      const center = Math.max(w + 5, Math.min(innerWidth - w - 5, x))
      const middle = y + 11
      if (occupied.some(o => Math.abs(o.x - center) < o.w + w + 4 && Math.abs(o.y - middle) < o.h + 14))
        continue
      occupied.push({ x: center, y: middle, w, h: 12 })
      label.gap = laps ? (laps < 0 ? '−' : '+') + Math.abs(laps) + (Math.abs(laps) === 1 ? ' LAP' : ' LAPS') : ''
      label.visible = true
      label.width = 2 * w
      label.x = center
      label.y = y
      label.opacity = Math.min(1, (56 - gap) / 14)
    }
    display.place(labels)
    weapons.update(dt, t, race, me, calm, cars)
  }

  function present(dt, output = null) {
    if (gpu) {
      if (output) renderer.setRenderTarget(output)
      if (gpu.render(scene, camera, dt, optics, driving && quality === 'ultra', output ? 1 : fraction) === false) {
        // WebGPU's first shadow pass has no film grade or glow. It can
        // allocate render targets but cannot release the start screen.
        invalid = true
        return false
      }
    } else {
      // Only reuse shadow programs seen in this Adaptive race. In particular
      // never borrow the menu's sun map on a low-spec grid.
      if (!driving || quality !== 'auto') warmSun = null
      else if (renderer.shadowMap.enabled) warmSun = sun
      film(scene, camera, optics, scale, output, driving && quality !== 'ultra', warmSun, output ? 1 : fraction)
    }
  }
  function workshop() {
    studio ??= createStudio({
      size,
      advance: incremental ? advanceBuild : undefined,
      renderer,
      gpu,
      scene,
      sky: skyLight,
      sun,
      software,
      refresh() {
        invalid = true
      }
    })
    return studio
  }
  function render(dt, race, me, editing = false, frameTime = dt, holdGrid = false) {
    let reuse = false
    checkingGrid = false
    // An abandoned grid must not issue more draws against the new scene.
    if (warming && race?.time !== 0) {
      warming = null
      compiling = null
    }
    if (!editing) {
      if (!loadCourse()) return false
      if (race && assembling && !loadGrid()) return false
      if ((!race || race.time === 0) && stage.pending) return false
      // Keep menu uploads interruptible too. Starting a race replaces
      // this iterator with the complete grid, including its effects.
      if (race) menuUploads = null
      else if (menuUploads) {
        if (!advanceBuild(menuUploads)) return false
        menuUploads = null
        return false
      }
      if (incremental && race?.time === 0) {
        if ((details && performance.now() < detailDeadline) || stage.detailPending) return false
        let prime = primeAfterGrid
        if (uploads) {
          if (!advanceBuild(uploads)) return false
          uploads = null
          // Show the first software picture before linking the hidden
          // effects. The grid still waits for those programs before GO.
          // WebGPU needs that picture too. It allocates the sun map
          // and the render targets that its shaders are built for.
          primeAfterGrid = !!gpu || (inWorker && software)
          prime = !primeAfterGrid
        }
        if (prime) {
          primeAfterGrid = false
          const parallel = !gpu && !software && renderer.extensions.has('KHR_parallel_shader_compile')
          if (gpu || parallel || inWorker) {
            if (!gpu) paintLight.update(cars, me.s)
            compiling = startShaders(!!gpu || software)
          }
        }
        if (compiling) {
          if (!advanceBuild(compiling)) return false
          compiling = null
          // Only the second warm phase can reuse a stationary grid. A late
          // body, texture, reflection or resize still needs a fresh draw.
          reuse = holdGrid && software && inWorker && primed && !details && !race.replay &&
            race.gridTicks == null && !invalid && lastMap === stage.revision && stage.fraction === 1
        }
      }
    }
    // Keep one frame in flight on software WebGL. A long queue can block
    // the main thread long enough to miss input and reconnect deadlines.
    if (pendingDraw) {
      if (gl.clientWaitSync(pendingDraw, 0, 0) === gl.TIMEOUT_EXPIRED) {
        budget.frame(frameTime, false)
        return
      }
      gl.deleteSync(pendingDraw)
      pendingDraw = null
    }
    if (reuse) {
      pendingDraw = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (pendingDraw) {
        // No canvas update will flush this fence for us.
        checkingGrid = true
        display.presenting?.()
        gl.flush()
        return gridReady
      }
    }
    if (!race && selection) {
      if (!selection.ready && performance.now() < selection.until) {
        // Download the probe and build the room in the time the body
        // worker spends shaping the car. Nothing is drawn until both fit.
        if (editing) workshop().ready()
        return false
      }
      fitSelection()
      // Separate trim assembly from the first upload and reflection pass.
      return false
    }
    // Once the camera stops, refine the still image over a few frames.
    // A texture completion, edit or resize invalidates all its exposures.
    const still = !race && (editing || progress === 1)
    if (driving !== !!race || editing !== !!lastEdit) {
      if (race || lastEdit) photograph.reset(true)
      if (!race) particles.reset()
      progress = 0
      driving = !!race
      adapt(budget.reset(), true)
      invalid = true
    } else if (still && !invalid && lastMap === stage.revision) {
      const drawn = photograph.step(dt, quality, camera, output => {
        optics.update(camera, sun, null, track, null, calm, cars, null)
        if (editing) optics.night = optics.desert = optics.light.z = 0
        present(0, output)
      })
      if (drawn && software) pendingDraw = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      return drawn
    } else if (race) adapt(budget.frame(cost ? cost.share(frameTime) : frameTime, true, race.gridTicks < 0))
    if (race) cost?.begin()
    if (!race) photograph.reset()
    let far = 0
    lastEdit = editing
    lastMap = stage.revision
    invalid = false
    if (!editing) studio?.hide()
    stage.hide(editing)
    let atRail = false
    if (editing) {
      projectSun(track, null, null, true)
      game.visible = false
      if (!workshop().ready()) {
        invalid = true
        return false
      }
      paintLight.update(showcase, -56, studio.probe)
      far = studio.draw(camera, showcase, controls, dt, calm)
      controls.direct = false
    } else {
      const time = stage.tick(race, dt)
      if (race) drive(race, me, time, dt)
      else paddock(dt)
      atRail = stage.update(dt, focus, camera, race, me, scale, calm, renderer.shadowMap.enabled)
      // The joust replay can replace the chase camera in stage.update.
      // Cull and face the live particles only after that camera cut.
      if (race) particles.render(dt, camera)
      paintLight.update(race ? cars : showcase, me?.s ?? paddockSpots[track.id].s)
      projectSun(
        track,
        race ? cars : [showcase],
        race?.cars ?? [parked],
        renderer.shadowMap.enabled,
        paintLight.exposure
      )
    }
    // The fixed rail camera has none of the car's forward motion.
    const subject = me && !atRail ? cars[race.cars.indexOf(me)] : null
    optics.update(camera, sun, subject, track, me, calm, cars, race, chase)
    optics.focusLimit = far
    if (editing) {
      optics.night = optics.desert = 0
      optics.light.z = 0
    }
    // First shader submission can take longer than all the texture uploads.
    display.presenting?.()
    if (present(dt) === false) return false
    renderTick = race?.gridTicks ?? 0
    if (race) cost?.end()
    // A submitted race frame can still be compiling pipelines. Wait on the
    // actual GPU queue during grid preparation, never during live play.
    if (software || (gl && race?.time === 0 && race.gridTicks == null))
      pendingDraw = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    const device = gpu?.renderer.backend?.device
    if (device && race?.time === 0 && race.gridTicks == null) {
      gpuPending = true
      const ready = () => {
        gpuPending = false
      }
      device.queue.onSubmittedWorkDone().then(ready, ready)
    }
    return true
  }
  return {
    software,
    gpuName,
    prepare,
    // Only CPU builders can run between requests in the render worker.
    // Upload limits, shader waits and actual draws stay on the frame path.
    buildTask(mode) {
      if (mode === 'garage') return studio?.building ? studio.ready : undefined
      if (building) return loadCourse
      if (mode === 'race' && assembling) return loadGrid
    },
    get renderTick() {
      return renderTick
    },
    loadingStatus(mode) {
      if (mode === 'garage') {
        if (selection || !showcase) return ['Fitting bodywork', 12]
        return studio?.loadingStatus ?? ['Opening garage', 42]
      }
      if (course !== track) return ['Preparing circuit', 2]
      if (building) return [workload.label, workload.value]
      if (mode === 'race' && assembling) return ['Preparing cars', 55 + Math.min(8, cars.length)]
      if (mode === 'race') {
        if (checkingGrid) return ['Checking grid', 98, 'held']
        if (warming?.status) return warming.status
        if (stage.detailPending) return ['Preparing figures', 71]
      }
      if (stage.fraction < 1 && stage.pending) return ['Loading textures', 63 + Math.floor(7 * stage.fraction)]
      if (stage.lightingPending) return ['Loading reflections', 70]
      if (mode === 'race' ? details && performance.now() < detailDeadline : selection) return ['Fitting bodywork', 70]
      if (mode === 'race' ? uploads : menuUploads) return ['Uploading textures', 74]
      if (mode === 'race' && primeAfterGrid) return ['Lighting the grid', 84, 'first']
      return [mode === 'race' ? 'Lighting the grid' : 'Rendering preview', 84]
    },
    configure,
    pin,
    get resolution() {
      const { width, height } = renderer.domElement
      return { scene: [Math.round(width * fraction), Math.round(height * fraction)], output: [width, height] }
    },
    async portrait() {
      // Persist the build immediately. Its optional thumbnail can wait for
      // the worker, and a newer edit must never supply the old slot's car.
      const job = selection
      if (job && !job.ready) {
        const paint = job.driver.color
        await job.pending
        if (job.driver.color !== paint || (selection ? selection !== job : signature !== job.signature)) return null
      }
      if (selection) fitSelection()
      return carPortrait(renderer, gpu, showcase, studio?.probe ?? scene.environment)
    },
    photograph() {
      // Never satisfy a request on the first editor frame with a saved
      // paddock plate or the previous paint, camera or canvas size.
      if (!lastEdit || invalid) photograph.reset()
      return photograph.request()
    },
    drawComplete() {
      return !gpuPending && (!pendingDraw || gl.clientWaitSync(pendingDraw, 0, 0) !== gl.TIMEOUT_EXPIRED)
    },
    customize,
    select,
    setup,
    render,
    // Keep the track, car meshes and GPU programs. Only the driver's
    // position, moving suspension and temporary effects jump on a seek.
    rewind() {
      onboard = null
      particles.reset()
      chase.reset()
      hazards?.reset()
      weapons?.reset()
      for (const car of cars) {
        const data = car.userData
        data.flight = false
        data.chassis = suspension()
        for (const wheel of data.wheels ?? []) wheel.userData.angle = 0
      }
    },
    get stale() {
      return invalid || lastMap !== stage.revision
    },
    get settled() {
      return (
        !driving && !selection && !pendingDraw && !invalid && lastMap === stage.revision &&
        (lastEdit || progress === 1) && photograph.settled(quality)
      )
    },
    event(event, car) {
      weapons?.event(event, car)
    },
    impact(event, car, mine) {
      particles.impact(event, car)
      hazards?.impact(event, car)
      if (mine && event.type === 'impact') chase.impact(event.strength, event.side, event.source)
    },
    rotate(delta, elevation = 0) {
      if (delta == null) {
        Object.assign(controls, { view: 'hero', zoom: 1, lift: 0, angle: 0, full: false, direct: false })
      } else {
        controls.direct = true
        controls.angle += delta
        controls.lift = T.MathUtils.clamp(controls.lift + elevation, -1.1, 2.55)
      }
      invalid = true
    },
    fullView(value) {
      controls.full = value
      invalid = true
    },
    inspect(view = 'hero', angle = 0, lift = 0) {
      Object.assign(controls, { view, zoom: 1, lift, angle, direct: false })
      invalid = true
    },
    zoom(factor) {
      controls.direct = true
      controls.zoom = T.MathUtils.clamp(controls.zoom * factor, 0.89, 2.65)
      invalid = true
    },
    shake() {
      chase.impact(0.89, 0)
    },
    stats: renderer.info
  }
}
