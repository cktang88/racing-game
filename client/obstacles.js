import { hayCart } from './hay-cart.js'
import { VisibleGroup } from './visible-group.js'
import { finishBuild } from './build-steps.js'
import { gateLane } from '../shared/course.js'
import * as T from 'three'
import { obstacleModelSteps } from './obstacle-models.js'
import { roadSetting } from './road-setting.js'
import { cargoSurface } from './obstacle-cargo.js'
import { makeOcclusion, surfaceSteps } from './obstacle-surfaces.js'

const { clamp } = T.MathUtils
const turn = new T.Quaternion()
const up = new T.Vector3()

// Use world-space visibility, including shortcuts running beside the main
// carriageway. Interpolate cached road samples to avoid road queries in draw.
function* sightLines(track) {
  const rows = []
  for (const [route, cut] of [null, ...track.cuts].entries()) {
    const start = cut?.start ?? 0
    const end = cut?.end ?? track.length
    const table = new Float32Array((Math.ceil(end - start) + 1) * 5)
    for (let i = 0; i < table.length; i += 5) {
      if (i % 2560 === 0) yield
      const p = track.sample(start + i / 5, 0, route)
      table[i] = p.x
      table[i + 1] = p.y
      table[i + 2] = p.z
      table[i + 3] = Math.cos(p.heading)
      table[i + 4] = Math.sin(p.heading)
    }
    rows.push({ start, table })
  }
  const eye = new T.Vector3()
  return me => {
    const { table, start } = rows[me.route || 0] || rows[0]
    const along = clamp(track.local(me.s) - start, 0, table.length / 5 - 1)
    const i = Math.min(Math.floor(along) * 5, table.length - 10)
    const t = along - i / 5
    const a = 1 - t
    const x = me.x || 0
    return eye.set(
      a * (table[i] + x * table[i + 3]) + t * (table[i + 5] + x * table[i + 8]),
      a * table[i + 1] + t * table[i + 6] + (me.lift || 0),
      a * (table[i + 2] + x * table[i + 4]) + t * (table[i + 7] + x * table[i + 9])
    )
  }
}

function hardware(geometry, material) {
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

function moving(mesh, shape, kind) {
  return {
    mesh,
    shape,
    kind,
    material: mesh.material,
    faded: null,
    floor: 0,
    velocity: new T.Vector3(),
    axis: new T.Vector3(),
    omega: 0
  }
}

// Height of the road above the initial tangent plane, sampled ahead in
// physical metres. A tumbling barrel can reach a different slope in a
// fraction of a second. Keep its ballistic path straight through a turn.
const stepLength = 2.5
function groundAhead(prop, track, start) {
  const height = new Float32Array(29)
  const sine = Math.sin(start.pitch),
    cosine = Math.cos(start.pitch)
  let p = start,
    s = prop.s
  for (let i = 1; i < height.length; i++) {
    const lateral = clamp(1 - p.curvature * prop.x, 0.94, 1.06)
    s += stepLength / ((p.rate ?? 1) * lateral)
    p = track.sample(s, prop.x, prop.route)
    height[i] = (p.y - start.y - i * stepLength * sine) / cosine
  }
  return { height, sine, cosine }
}
function translucent(material) {
  const faded = material.clone()
  faded.transparent = true
  faded.blending = T.NormalBlending
  faded.depthWrite = false
  return faded
}

function place(prop, track, models, material, plane, shade) {
  const root = new VisibleGroup()
  root.name = 'Road ' + prop.type + ' ' + prop.id
  const p = track.sample(prop.s, prop.x, prop.route)
  root.position.set(p.x, p.y + 0.012, p.z)
  root.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
  root.visible = false
  root.updateMatrix()
  root.matrixAutoUpdate = false
  const model = models[prop.type]
  const main = hardware(model.far, material)
  const shadow = new T.Mesh(plane, shade)
  const span = prop.radius * 3.95
  shadow.scale.set(span, 1, prop.type === 'break' ? 1.32 : span)
  shadow.position.y = 0.01
  root.add(shadow, main)
  const parts = []
  if (prop.type === 'break') {
    for (const fragment of model.pieces) {
      const mesh = hardware(fragment.geometry, material)
      mesh.visible = false
      parts.push(moving(mesh, fragment, prop.type))
      root.add(mesh)
    }
  } else if (prop.type !== 'tire') parts.push(moving(main, null, prop.type))
  const restYaw =
    prop.type === 'cone' ? Math.sin(prop.s * 4) * 0.37 : prop.type === 'barrel' ? Math.sin(prop.s) * 0.28 : 0
  const road = parts.length ? groundAhead(prop, track, p) : null
  const slot = { root, main, model, shadow, parts, restYaw, age: -1, prop, road, cleared: prop.cooldown > 0 }
  restore(slot)
  return slot
}

function restore(slot) {
  const { main, shadow, parts, model } = slot
  slot.age = -1
  main.visible = true
  main.position.set(0, model.pivot, 0)
  main.rotation.set(0, slot.restYaw, 0)
  main.scale.setScalar(1)
  shadow.visible = true
  shadow.position.set(0, 0.01, 0)
  shadow.rotation.set(0, slot.restYaw, 0)
  for (const piece of parts) {
    piece.mesh.material = piece.material
    piece.mesh.visible = !piece.shape
  }
}

function launch(slot, speed, side, lateral) {
  const { prop, main, parts } = slot
  slot.age = 0
  slot.strength = clamp(speed / 55, 0.12, 1)
  slot.direction = side || Math.sign(prop.x) || 1
  if (prop.type === 'tire') return
  const heavy = prop.type === 'barrel'
  const energy = Math.min(75, speed)
  main.visible = prop.type !== 'break'
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i],
      f = part.shape,
      mesh = part.mesh
    const sign = f && i % 2 === 1 ? -slot.direction : slot.direction
    const drift = f ? (i - 2) * 0.034 : 0
    if (f) {
      mesh.position.set(f.x, f.y, f.z)
      mesh.rotation.set(0, 0, 0)
      mesh.visible = true
    }
    // The ballasted drum retains less of the incoming momentum. The slats
    // and feet have different lever arms, launch angles and tumbling axes.
    const leg = f && i >= 3
    const upward = leg ? 0.077 : 0.14 + drift * 0.52
    const along = leg ? 0.72 + drift : 0.91 + drift
    part.velocity.set(
      lateral * 0.23 + sign * energy * (heavy ? 0.104 : 0.153 + drift),
      Math.min(heavy ? 4.7 : 6.8, energy * (heavy ? 0.105 : upward)),
      -energy * (heavy ? 0.69 : along)
    )
    part.axis.set(1 - i * 0.29, sign * (0.32 + i * 0.16), sign * (0.35 - i * 0.19)).normalize()
    part.omega = Math.min(19, energy * (heavy ? 0.18 : 0.34 + drift))
  }
}

// Support distance in the current orientation, measured down from the
// off-centre pivot. The cone can land on either its rubber foot or its tip.
function support(part) {
  const q = part.mesh.quaternion
  up.set(2 * (q.x * q.y + q.z * q.w), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.x * q.w))
  const f = part.shape
  if (f) return f.w * Math.abs(up.x) + f.h * Math.abs(up.y) + f.d * Math.abs(up.z)
  const radius = Math.hypot(up.x, up.z)
  if (part.kind === 'cone')
    return Math.max(0.235 * up.y + 0.272 * (Math.abs(up.x) + Math.abs(up.z)), 0.04 * radius - 0.605 * up.y)
  return Math.max(0.455 * up.y + 0.507 * radius, 0.374 * radius - 0.555 * up.y)
}

function tumble(part, dt, heavy, road) {
  const { mesh, velocity: v, axis } = part
  const p = mesh.position
  // Integrate gravity in the tilted coordinate frame at launch.
  const drag = Math.exp(-dt * (heavy ? 0.44 : 0.77))
  v.x *= drag
  v.z *= drag
  p.addScaledVector(v, dt)
  p.y -= 4.905 * dt * dt * road.cosine
  p.z += 4.905 * dt * dt * road.sine
  v.y -= 9.81 * dt * road.cosine
  v.z += 9.81 * dt * road.sine
  mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, part.omega * dt))
  const h = road.height
  const at = clamp(-p.z / stepLength, 0, h.length - 1)
  const i = Math.min(h.length - 2, Math.floor(at))
  part.floor = h[i] + (at - i) * (h[i + 1] - h[i])
  part.slope = (h[i + 1] - h[i]) / stepLength
  const ground = part.floor + support(part)
  if (p.y < ground) {
    p.y = ground
    const normalSpeed = v.y + v.z * part.slope
    const bounce = normalSpeed < -0.48
    const impulse =
      (Math.max(0, -normalSpeed) * (bounce ? (heavy ? 1.19 : 1.34) : 1)) / (1 + part.slope * part.slope)
    v.y += impulse
    v.z += impulse * part.slope
    if (bounce) {
      v.z *= 0.74
      v.x *= 0.76
      part.omega *= 0.69
    } else part.omega *= Math.exp(-dt * 5)
  }
}

function animate(slot, dt) {
  slot.age += dt
  const { main, parts, age, shadow, prop } = slot
  if (prop.type === 'tire') {
    if (age > 0.44) return restore(slot)
    const crush = slot.strength * Math.sin(age * 23) * Math.exp(-age * 10)
    main.scale.set(1 - 0.084 * crush, 1 + 0.056 * crush, 1 - 0.164 * crush)
    main.position.set(0.092 * slot.direction * crush, 0, -0.24 * crush)
    main.rotation.x = -0.063 * crush
    return
  }
  if (age > 1.55) return restore(slot)
  for (let remaining = dt; remaining > 0; remaining -= 1 / 60) {
    const step = Math.min(remaining, 1 / 60)
    for (let i = 0; i < parts.length; i++) tumble(parts[i], step, prop.type === 'barrel', slot.road)
  }
  const p = parts[0].mesh.position
  shadow.visible = prop.type !== 'break' && p.y - parts[0].floor < 1.46
  shadow.position.set(p.x, parts[0].floor + 0.01, p.z)
  shadow.rotation.x = Math.atan(parts[0].slope)
}

// A cone or a rotating slat can pass directly through the chase camera.
// Fade only tumbling pieces approaching the lens. Keep the solid atlas
// shared by every untouched obstacle, including the next lap's respawns.
function clearLens(slot, lens, boom, point) {
  for (const part of slot.parts) {
    const { mesh, material } = part
    const opacity =
      boom > 0
        ? T.MathUtils.smoothstep(
            point.copy(mesh.position).applyMatrix4(slot.root.matrix).distanceTo(lens) / boom,
            0.39,
            0.8
          )
        : 1
    mesh.visible = opacity > 0
    if (!part.shape) slot.shadow.visible = mesh.visible && mesh.position.y - part.floor < 1.46
    if (!mesh.visible || opacity === 1) {
      mesh.material = material
      continue
    }
    part.faded ||= translucent(material)
    mesh.material = part.faded
    part.faded.opacity = opacity
  }
}

// The fixed road marks share a draw. Keep both beacons on the gate
// itself so they move with it.
function sweep(side, shape, finish, pose = new T.Matrix4()) {
  const marks = new T.InstancedMesh(shape, finish, 9)
  for (let i = 0; i < marks.count; i++) marks.setMatrixAt(i, pose.setPosition(side * (0.5 + i * 0.97), 0, 0.54))
  return marks
}

// Repeat the red-and-gold lozenge on the wagon blanket across its path.
function cartSweep(side) {
  const diamond = new T.RingGeometry(0, 0.317, 4, 4).rotateX(-Math.PI / 2)
  const p = diamond.attributes.position
  const colours = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const red = new T.Color(0x9f1617),
    gold = new T.Color(0xffdf84)
  for (let i = 0; i < p.count; i++) {
    const c = Math.hypot(p.getX(i), p.getZ(i)) < 0.21 ? red : gold
    colours.setXYZ(i, c.r, c.g, c.b)
  }
  diamond.setAttribute('color', colours)
  return sweep(side, diamond, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))
}

export function makeProps(group, track, obstacles) {
  return finishBuild(propSteps(group, track, obstacles))
}

export function* propSteps(group, track, obstacles) {
  const point = new T.Vector3()
  const kits = new Map()
  const detailed = new Set()
  const shadows = {}
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2)
  const position = yield* sightLines(track)
  let lights, bulb
  const slots = []
  for (const prop of obstacles) {
    if (prop.period || slots.length % 8 === 0) yield
    // A shared atlas and two levels of detail for each setting actually
    // present. Historic roads never need the city hardware atlas.
    const setting = roadSetting(track, prop.s, prop.route)
    if (!kits.has(setting)) {
      const surfaces = setting ? cargoSurface(setting) : yield* surfaceSteps(track.id === 'nami')
      // Solid atlas texels already have alpha 1. Explicitly disable blending
      // to keep the opaque pass and share its shader with clearLens fades.
      surfaces.material.blending = T.NoBlending
      yield
      const models = yield* obstacleModelSteps(setting)
      // Wreckage fades in front of the lens. Keep an example for warm-up.
      const wreck = hardware(models.barrel.near, translucent(surfaces.material))
      wreck.castShadow = true
      kits.set(setting, { models, surfaces, wreck })
    }
    const { models, surfaces, wreck } = kits.get(setting)
    const shade = (shadows[prop.type] ||= makeOcclusion(prop.type))
    const slot = place(prop, track, models, surfaces.material, plane, shade)
    slot.root.userData.spares = [wreck]
    // Most props start on their distant mesh. Nami's tyre stack and
    // barricade would otherwise upload four large buffers each inside 36 m.
    // Keep one detached example per shared geometry for grid preparation.
    const near = slot.model.near
    if (near.attributes.position.array.byteLength > 64 * 1024 && !detailed.has(near)) {
      detailed.add(near)
      slot.root.userData.spares.push(hardware(near, surfaces.material))
    }
    if (prop.period) {
      if (prop.wagon) {
        slot.cart = hayCart()
        slot.root.add(slot.cart)
        slot.shadow.scale.z = 2.32
        slot.guide = cartSweep(prop.side)
      } else {
        // The working port keeps the lit line and beacons above wet asphalt.
        lights ||= new T.MeshBasicMaterial({ color: new T.Color(3.8, 1.3, 0.04) })
        bulb ||= new T.SphereGeometry(0.086, 8, 6)
        slot.guide = sweep(prop.side, bulb, lights, new T.Matrix4().makeScale(1.8, 0.38, 0.8))
        for (const side of [-1, 1]) {
          const beacon = new T.Mesh(bulb, lights)
          beacon.position.set(side * 0.94, 1.15 - slot.model.pivot, 0.07)
          slot.main.add(beacon)
        }
      }
      const start = track.sample(prop.s)
      slot.guide.position.set(start.x, start.y + 0.05, start.z)
      slot.guide.rotation.copy(slot.root.rotation)
    }
    slot.main.name = prop.type
    slots.push(slot)
  }
  // Install all the props together so abandoning a partially built grid
  // cannot leave old guides or slats in the live scene.
  for (const slot of slots) {
    if (slot.guide) group.add(slot.guide)
    group.add(slot.root)
  }
  let resumed = false
  function impact(event, car) {
    const slot = slots[event.other]
    if (!slot || event.source !== slot.prop.type || slot.cleared) return
    if (slot.age >= 0 && event.source !== 'tire') return
    launch(slot, event.speed ?? car?.v ?? 40, event.side, car?.vx ?? 0)
  }
  function update(dt, obstacles, me, lens, time) {
    if (!me) return
    const eye = position(me)
    const boom = lens ? eye.distanceTo(lens) : 0
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i],
        p = obstacles[i]
      if (slot.guide && slot.age < 0) {
        const x = time == null ? p.x : gateLane(p, time)
        slot.cart?.roll(x)
        const q = track.sample(p.s, x)
        slot.root.position.set(q.x, q.y + 0.012, q.z)
        slot.root.updateMatrix()
      }
      const d = eye.distanceToSquared(slot.root.position)
      if (slot.guide) slot.guide.visible = d < 130 ** 2 && !p.cooldown
      const gone = p.cooldown > 0
      if (p.type === 'tire') {
        const touching =
          me.tireS != null && me.route === p.route && Math.abs(track.gap(me.tireS - p.s)) < 0.08
        if (touching && !slot.touching && slot.age < 0 && !resumed)
          launch(slot, me.v ?? 35, Math.sign(p.x), 0)
        slot.touching = touching
      }
      if (gone !== slot.cleared) {
        // Online the single cleared bit is authoritative. A second hit in
        // one audio cooldown can remove a prop without its own impact event.
        if (gone && slot.age < 0 && d < 150 * 150 && !resumed && dt < 0.4) {
          const local = me.route === p.route && Math.abs(track.gap(me.s - p.s)) < 6
          launch(slot, local ? (me.v ?? 40) : 40, local ? Math.sign(p.x - me.x) : 0, local ? (me.vx ?? 0) : 0)
        } else if (!gone) restore(slot)
        slot.cleared = gone
      }
      if (slot.age >= 0 && dt > 0) animate(slot, dt)
      const visible = d < 150 * 150 && (!gone || slot.age >= 0)
      slot.root.visible = visible
      if (!visible) continue
      if (slot.age < 0) slot.shadow.visible = d < 48 * 48
      const detail = d < 36 * 36 || slot.age >= 0
      if (slot.cart) {
        slot.cart.visible = slot.age < 0
        slot.main.visible = false
      }
      slot.main.geometry = detail ? slot.model.near : slot.model.far
      slot.main.castShadow = d < 22 * 22
      if (slot.age >= 0 && slot.parts.length) clearLens(slot, lens, boom, point)
      if (slot.prop.type === 'break' && slot.age >= 0) {
        for (const part of slot.parts) part.mesh.castShadow = slot.main.castShadow
      }
    }
    resumed = false
  }
  function reset() {
    resumed = true
    for (const slot of slots) {
      restore(slot)
      slot.root.visible = false
      slot.cleared = false
    }
  }
  function dispose() {
    for (const slot of slots) {
      for (const part of slot.parts) part.faded?.dispose()
      slot.guide?.removeFromParent()
      slot.guide?.dispose()
      if (slot.cart) {
        slot.cart.dispose()
        slot.guide.geometry.dispose()
        slot.guide.material.dispose()
      }
      slot.root.removeFromParent()
    }
    for (const { models, surfaces, wreck } of kits.values()) {
      wreck.material.dispose()
      for (const m of Object.values(models)) {
        m.near.dispose()
        m.far.dispose()
        for (const piece of m.pieces) piece.geometry.dispose()
      }
      surfaces.dispose()
    }
    for (const shade of Object.values(shadows)) {
      shade.map.dispose()
      shade.dispose()
    }
    bulb?.dispose()
    lights?.dispose()
    plane.dispose()
  }
  return { update, impact, reset, dispose }
}
