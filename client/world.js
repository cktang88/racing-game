import { filterShadow } from './tent-shadow.js'
import { roadLight } from './road-light.js'
import { frameBudget } from './frame-budget.js'
import { lens } from './lens.js'
import { createFilm } from './film.js'
import { tireEffects } from './effects.js'
import { suspension, solveChassis, wheelMotion } from '../shared/vehicle.js'
import * as T from 'three'
import { trackFor } from '../shared/track.js'
import { collectibleStand } from './collectibles.js'
import { createCar } from './car.js'
import { stillPlate } from './still.js'
import { carPortrait } from './car-portrait.js'
import { createStudio } from './showroom.js'
import { createStage } from './stage.js'
import { weaponEffects } from './weapon-effects.js'
import { makeProps } from './obstacles.js'
import { texture } from './textures.js'

const PI = Math.PI,
  { sin, cos } = Math
const here = (mesh, p, h = 0) => mesh.position.set(p.x, p.y + h, p.z)
function makeCar(c, detailed) {
  const { color, power, chassis, aero, finishStyle, livery, decal } = c
  const model = createCar(color, detailed, c.model ?? power, chassis, aero, finishStyle, livery, decal, c)
  model.traverse(o => {
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = o.receiveShadow = true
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
  cabin.rotation.set(chassis.pitch, 0, chassis.roll)
  const hover = c.chassis === 'hover'
  cabin.position.y = (hover ? cabin.position.y : rideHeight) + chassis.heave
  for (const wheel of wheels) {
    const { radius } = wheel.userData
    const { x, z } = wheel.position
    const { steering, omega, travel } = wheelMotion(chassis, c, x, z, radius)
    wheel.userData.angle = (wheel.userData.angle - dt * omega) % (2 * PI)
    wheel.rotation.x = wheel.userData.angle
    wheel.rotation.y = -steering
    wheel.position.y = radius + travel
  }
}

export function createWorld(canvas, gpu) {
  let track = trackFor('lido')
  const sample = (s, x, route) => track.sample(s, x, route)
  const signedGap = d => track.gap(d)
  const renderer =
    gpu?.renderer || new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const gl = gpu ? null : renderer.getContext()
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!info && /SwiftShader|llvmpipe|Software Rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const optics = lens()
  const photograph = stillPlate(renderer, software)
  const film = gpu ? null : createFilm(renderer, software)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 1, 0.12, 720)
  const sun = new T.DirectionalLight(0xfff7e8, 2.18)
  const skyLight = new T.HemisphereLight()
  scene.add(skyLight, sun, sun.target)
  sun.castShadow = true
  // Layer one retains off-camera casters in the local sun map.
  sun.shadow.camera.layers.enable(1)
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 0.95
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 4, far: 120 })
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00012
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.enabled = !software
  const stage = createStage(scene, skyLight, sun, software)
  const paintLight = roadLight(() => {
    invalid = true
  })
  let hazards, weapons
  let studio
  const controls = { view: 'hero', zoom: 1, lift: 0, angle: 0 }
  function select(id) {
    if (id !== track.id) studio?.hide()
    track = trackFor(id)
    stage.select(track)
    paintLight.select(track)
    invalid = true
  }
  const game = new T.Group()
  scene.add(game)
  const particles = tireEffects(scene)

  const budget = frameBudget(software)
  let quality = 'auto',
    chaseView = 'chase',
    calm = false
  let scale = 1,
    driving = false,
    invalid = true,
    lastEdit,
    lastMap
  function resize() {
    invalid = true
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    const sizeLimit = Math.sqrt(budget.pixels(driving) / Math.max(1, w * h))
    const ideal = Math.min(devicePixelRatio, quality === 'ultra' ? 2 : 1.65, sizeLimit)
    // Preserve native pixel edges on very small screens and in static menus.
    const factor =
      software && !driving ? 1 : Math.max(scale, Math.min(1, Math.sqrt(165000 / Math.max(1, w * h)) / ideal))
    renderer.setPixelRatio(ideal * factor)
    renderer.setSize(w, h, false)
  }
  resize()
  window.addEventListener('resize', resize)
  const focus = new T.Vector3()
  const stands = collectibleStand()
  const bubble = new T.SphereGeometry(1, 24, 16)
  const shield = new T.ShaderMaterial({
    name: 'shield',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying float edge;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        edge=1.-abs(dot(normalize(-v.xyz),normalize(normalMatrix*normal)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `varying float edge;
      void main(){gl_FragColor=vec4(.08,.82,1.,.065+pow(edge,2.));}`
  })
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
    cars = [],
    pickups = [],
    labels = [],
    nitro = 0,
    kick = 0,
    jolt = 0
  let pendingDraw = null
  function adapt(next, force = false) {
    if (next === scale && !force) return
    scale = next
    renderer.shadowMap.enabled = (!software || quality === 'ultra') && scale > 0.7
    gpu?.adapt(scale)
    resize()
  }
  function configure(options) {
    chaseView = options.camera
    calm = options.reducedMotion
    if (quality !== options.quality) {
      quality = options.quality
      adapt(budget.reset(quality), true)
    }
    invalid = true
  }
  function customize(driver) {
    select(driver.track)
    // Body colour does not affect the geometry, vinyl masks or trim.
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
      showcase.userData.setColor(driver.color)
      showcase.userData.coat = driver.color
      return
    }
    signature = next
    if (showcase) {
      scene.remove(showcase)
      showcase.userData.dispose()
    }
    invalid = true
    showcase = makeCar(driver, true)
    scene.add(showcase)
  }
  const tagLayer = document.getElementById('tags')
  function setup(race, id) {
    select(race.track)
    hazards?.dispose()
    weapons?.dispose()
    game.clear()
    weapons = weaponEffects(game, track)
    hazards = makeProps(game, track, race.obstacles)
    particles.reset()
    tagLayer.replaceChildren()
    for (const car of cars) car.userData.dispose()
    labels = []
    cars = race.cars.map(c => {
      const model = makeCar(c, c.id === id)
      const field = new T.Mesh(bubble, shield)
      field.scale.set(1.6, 1.45, 2.8)
      field.position.y = 0.77
      model.add(field)
      model.userData.field = field
      const veil = new T.Mesh(bubble, phase)
      veil.scale.set(1.48, 1.27, 2.79)
      veil.position.y = 0.72 + model.userData.rideHeight
      veil.visible = false
      model.userData.veil = veil
      model.add(veil)
      const label = document.createElement('span')
      label.textContent = c.name
      label.style.setProperty('--paint', c.color)
      tagLayer.append(label)
      labels.push(label)
      game.add(model)
      return model
    })
    pickups = race.pickups.map(p => {
      const container = stands.create(p, sample(p.s, p.x))
      game.add(container)
      return container
    })
    nitro = jolt = kick = 0
  }

  function paddock(t, dt) {
    const narrow = camera.aspect < 0.98
    game.visible = false
    showcase.visible = true
    const s = -56
    const p = sample(s, 0)
    here(showcase, p, 0.03)
    const a = 0.83 + (calm ? 0 : 0.055 * sin(t * 0.26))
    showcase.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
    showcase.userData.update(dt, 0, 0, false, false)
    const d = 7.9
    const widthFactor = Math.max(1, (narrow ? 1.18 : 1.57) / camera.aspect)
    camera.position.set(p.x + sin(a) * d, p.y + 1.85 + (calm ? 0 : 0.09 * sin(t * 0.5)), p.z + cos(a) * d)
    camera.fov = (360 / PI) * Math.atan(Math.tan((19 * PI) / 180) * widthFactor)
    camera.lookAt(p.x, p.y + 0.73, p.z)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      narrow ? 0 : -0.17 * innerWidth,
      innerHeight * (narrow ? 0.03 : -0.06),
      innerWidth,
      innerHeight
    )
    focus.set(p.x, p.y, p.z)
  }

  function chase(c, dt, t, ticks) {
    // Hold the gantry and the row in front in frame at launch. Ease into
    // the selected camera over the first second of acceleration.
    const launch = calm || ticks == null ? 0 : 1 - T.MathUtils.smoothstep(ticks, 0, 64)
    nitro += ((c.boosting ? 1 : 0) - nitro) * (1 - Math.exp(-dt * 8))
    jolt = Math.max(jolt - dt, 0)
    if (calm) nitro = jolt = kick = 0
    const distance = chaseView === 'wide' ? 1 : chaseView === 'close' ? -1 : 0
    const h = c.lift || 0
    const narrow = camera.aspect < 1.15
    camera.clearViewOffset()
    camera.fov = (narrow ? 68 : 50) + (calm ? 2 : c.v * 0.043) + nitro * 5.5 + distance * 1.6
    const p = sample(c.s, c.x, c.route)
    const u = sample(c.s + 8, c.x * 0.8, c.route)
    const back =
      (narrow ? 8.6 : 6.52) +
      launch * (narrow ? 0.37 : 1.06) +
      nitro * 0.38 +
      distance * (distance > 0 ? 1.32 : 0.64)
    const angle = p.heading + Math.max(-0.09, Math.min(0.09, p.curvature * 3.7))
    kick *= Math.exp(-dt * 10)
    const shake = jolt * 0.15
    camera.position.set(
      p.x - sin(angle) * back + c.steer * 0.14 + kick * cos(angle) + shake * sin(t * 87),
      p.y +
        (narrow ? 3.01 : 2.6) +
        distance * (distance > 0 ? 0.76 : 0.57) -
        back * p.pitch +
        0.72 * h +
        shake * cos(t * 76),
      p.z + cos(angle) * back + kick * sin(angle)
    )
    const ahead = sample(c.s + 15, c.x * 0.74, c.route)
    camera.lookAt(
      u.x,
      p.y + launch * (narrow ? 0.24 : 0.76) + (narrow ? 0.36 : 0.23) + (ahead.y - p.y) * 0.57 + 0.5 * h,
      u.z
    )
    if (!calm) camera.rotateZ(kick * 0.09 + c.steer * (c.drifting ? 0.032 : 0.011))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    focus.set(u.x, u.y, u.z)
  }

  const temp = new T.Vector3()
  function drive(race, me, t, dt) {
    game.visible = true
    showcase.visible = false
    chase(me, dt, t, race.gridTicks ?? (me.s < 0 ? -180 : null))
    phase.map.offset.x = (-0.48 * t) % 1
    hazards.update(dt, race.obstacles, me)
    // Give each collectible first claim on its screen space. Nearby rivals
    // get the remaining slots ahead of cars farther down the road.
    const occupied = [],
      candidates = []
    for (const p of race.pickups) {
      const obj = pickups[p.id]
      const d = signedGap(p.s - me.s)
      obj.visible = d > 0 && d < 170 && !p.cooldown
      if (!obj.visible) continue
      const size = stands.update(obj, p, t, d, camera.fov, scale)
      if (d > 90) continue
      temp.copy(obj.position)
      temp.y += obj.children[0].position.y
      temp.applyMatrix4(camera.matrixWorldInverse)
      if (temp.z >= 0) continue
      const r = (0.598 * innerHeight * size * camera.projectionMatrix.elements[5]) / -temp.z
      temp.applyMatrix4(camera.projectionMatrix)
      occupied.push({ x: (temp.x + 1) * innerWidth * 0.5, y: (1 - temp.y) * innerHeight * 0.5, w: r, h: r })
    }
    optics.focusDevices(pickups, camera)
    for (let i = 0; i < cars.length; i++) {
      const c = race.cars[i],
        model = cars[i],
        label = labels[i]
      const gap = signedGap(c.s - me.s)
      const mine = me.id === c.id
      label.hidden = true
      model.visible = gap > -5.2 && gap < 210
      if (!model.visible) continue
      const p = sample(c.s, c.x, c.route)
      here(model, p, 0.035 + c.lift)
      const slip = c.yaw
      model.rotation.set(p.pitch + c.tilt, -p.heading - slip, 0, 'YXZ')
      model.userData.update(dt, c.v, c.steer, c.boosting, c.braking)
      animateChassis(model, c, p, dt)
      particles.tick(c, model, dt)
      model.userData.field.visible = c.shield > 0
      model.userData.veil.visible = c.phase > 0
      model.userData.shadow.visible = c.lift < 0.3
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
      if (!mine && gap > 1 && gap < 56) {
        temp.copy(model.position)
        temp.y += 2.05
        temp.project(camera)
        const x = (temp.x + 1) * innerWidth * 0.5,
          y = (1 - temp.y) * innerHeight * 0.5 - 22
        if (temp.z > 1 || y < 55 || y > innerHeight * 0.72 || x < 0 || x > innerWidth) continue
        candidates.push({ x, y, gap, label })
      }
    }
    if (candidates.length) stage.reserveSigns(camera, occupied, innerWidth, innerHeight)
    candidates.sort((a, b) => a.gap - b.gap)
    for (const { x, y, gap, label } of candidates) {
      const w = Math.min(70, 14 + label.textContent.length * 4.6)
      const center = Math.max(w + 5, Math.min(innerWidth - w - 5, x))
      const middle = y + 11
      if (occupied.some(o => Math.abs(o.x - center) < o.w + w + 4 && Math.abs(o.y - middle) < o.h + 14))
        continue
      occupied.push({ x: center, y: middle, w, h: 12 })
      label.hidden = false
      label.style.maxWidth = 2 * w + 'px'
      label.style.transform = 'translate(' + center + 'px,' + y + 'px) translateX(-50%)'
      label.style.opacity = Math.min(1, (56 - gap) / 14)
    }
    particles.render(dt, camera)
    weapons.update(dt, t, race, me)
  }

  function present(dt, output = null) {
    if (gpu) {
      if (output) renderer.setRenderTarget(output)
      if (gpu.render(scene, camera, dt, optics) === false) invalid = true
    } else film(scene, camera, optics, scale, output)
  }
  function render(dt, race, me, editing = false) {
    if (!editing && lastEdit) photograph.reset(true)
    if (stage.pending && (!race || race.time === 0)) return false
    // Keep one frame in flight on software WebGL. A long queue can block
    // the main thread long enough to miss input and reconnect deadlines.
    if (pendingDraw) {
      if (gl.clientWaitSync(pendingDraw, 0, 0) === gl.TIMEOUT_EXPIRED) {
        budget.frame(dt, false)
        return
      }
      gl.deleteSync(pendingDraw)
      pendingDraw = null
    }
    // Stop submitting when the editor has settled. Camera transitions and
    // texture uploads call refresh. A live paddock still animates normally.
    const still = !race && (software || editing || calm)
    if (driving !== !!race || editing !== !!lastEdit) {
      if (!race) particles.reset()
      driving = !!race
      adapt(budget.reset(), software)
      invalid = true
    } else if (still && !invalid && lastMap === stage.revision) {
      if (!editing) return
      const drawn = photograph.step(dt, quality, camera, output => {
        optics.update(camera, sun, null, track, null, calm, cars, null)
        optics.night = optics.desert = optics.light.z = 0
        present(0, output)
      })
      if (drawn && software) pendingDraw = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      return drawn
    } else if (!still) adapt(budget.frame(dt, true))
    if (editing) photograph.reset()
    let far = 0
    lastEdit = editing
    lastMap = stage.revision
    invalid = false
    if (!editing) studio?.hide()
    stage.hide(editing)
    if (editing) {
      game.visible = false
      studio ??= createStudio({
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
      if (studio.pending) {
        invalid = true
        return false
      }
      paintLight.update(showcase, -56, studio.probe)
      far = studio.draw(camera, showcase, controls, dt, calm)
      controls.direct = false
    } else {
      if (race) drive(race, me, stage.elapsed, dt)
      else paddock(stage.elapsed, dt)
      stage.update(dt, focus, camera, race, me, scale, calm, renderer.shadowMap.enabled)
      paintLight.update(race ? cars : showcase, me?.s ?? -56)
    }
    optics.update(camera, sun, me ? cars[race.cars.indexOf(me)] : null, track, me, calm, cars, race)
    optics.focusLimit = far
    if (editing) {
      optics.night = optics.desert = 0
      optics.light.z = 0
    }
    present(dt)
    if (software && !race && !editing) return
    if (software) pendingDraw = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    return true
  }
  return {
    software,
    configure,
    portrait() {
      return carPortrait(renderer, gpu, showcase, studio?.probe ?? scene.environment)
    },
    photograph: photograph.request,
    drawComplete() {
      return !pendingDraw || gl.clientWaitSync(pendingDraw, 0, 0) !== gl.TIMEOUT_EXPIRED
    },
    customize,
    select,
    setup,
    render,
    event(event, car) {
      weapons?.event(event, car)
    },
    impact(event, car, mine) {
      particles.impact(event, car)
      hazards?.impact(event, car)
      if (mine && event.type === 'impact') {
        jolt = Math.max(jolt, 0.54 * event.strength)
        kick = event.side * event.strength * 0.31
      }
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
    inspect(view = 'hero') {
      Object.assign(controls, { view, zoom: 1, lift: 0, angle: 0, direct: false })
      invalid = true
    },
    zoom(factor) {
      controls.direct = true
      controls.zoom = T.MathUtils.clamp(controls.zoom * factor, 0.89, 2.65)
      invalid = true
    },
    shake() {
      kick = 0
      jolt = 0.48
    },
    stats: renderer.info
  }
}
