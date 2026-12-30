import * as T from 'three'
import { finishBuild } from './build-steps.js'
import { ITEMS } from '../shared/items.js'
import { weaponModelSteps } from './weapon-models.js'
import { lightField } from './weapon-light.js'
import { oilPatchSteps } from './weapon-oil.js'
import { traitLights } from './trait-lights.js'
import { shiftLights } from './shift-lights.js'
import { itemBursts } from './weapon-bursts.js'

const { sin, cos, PI } = Math
const colors = Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, new T.Color(v.color)]))
const white = new T.Color(0xfff7dc)
const clamp = T.MathUtils.clamp
const pathLength = 12

function flight() {
  return {
    id: null,
    frame: -1,
    s: 0,
    x: 0,
    route: 0,
    drift: 0,
    size: 0,
    path: new Float32Array(pathLength * 6)
  }
}

// The nozzle leaves a short ribbon in world space. Save its right vector too,
// so the two wakes at a spinning disc's tips follow the same curve through a
// bend. A corrected snapshot must never stretch the ribbon across the road.
function trace(state, pose, tail, split, width, reach, color, light) {
  const path = state.path,
    e = pose.matrix.elements
  const x = e[12] + tail * e[8],
    y = e[13] + tail * e[9],
    z = e[14] + tail * e[10]
  const d2 = (x - path[0]) ** 2 + (y - path[1]) ** 2 + (z - path[2]) ** 2
  if (d2 > 100) state.size = 0
  if (state.size === 0 || d2 > 0.2) {
    if (state.size) path.copyWithin(6, 0, Math.min((pathLength - 1) * 6, state.size * 6))
    state.size = Math.min(pathLength, state.size + 1)
    path[0] = x
    path[1] = y
    path[2] = z
    path[3] = e[0]
    path[4] = e[1]
    path[5] = e[2]
  }
  light.orient()
  for (let lateral = -split; lateral <= split; lateral += split ? 2 * split : 1) {
    let px = x + e[0] * lateral,
      py = y + e[1] * lateral,
      pz = z + e[2] * lateral
    let rx = e[0] * width,
      ry = e[1] * width,
      rz = e[2] * width
    let strength = 1,
      travelled = 0
    for (let i = 0; i < state.size * 6; i += 6) {
      const tx = path[i] + lateral * path[i + 3],
        ty = path[i + 1] + lateral * path[i + 4],
        tz = path[i + 2] + lateral * path[i + 5]
      const ds = Math.sqrt((tx - px) ** 2 + (ty - py) ** 2 + (tz - pz) ** 2)
      if (ds < 0.04) continue
      travelled += ds
      const end = Math.max(0, 1 - travelled / reach)
      const r = width * (0.28 + 0.72 * end)
      const ux = path[i + 3] * r,
        uy = path[i + 4] * r,
        uz = path[i + 5] * r
      light.segment(color, strength * 0.87, end * 0.87, px, py, pz, rx, ry, rz, tx, ty, tz, ux, uy, uz)
      if (end === 0) break
      px = tx
      py = ty
      pz = tz
      rx = ux
      ry = uy
      rz = uz
      strength = end
    }
  }
}

export function weaponEffects(group, track) {
  return finishBuild(weaponSteps(group, track))
}

export function* weaponSteps(group, track) {
  // Only install the batches once all their materials are ready. A new
  // course selection may abandon this build at any yield.
  const pending = new T.Group()
  const models = yield* weaponModelSteps(pending)
  yield
  const light = lightField(pending)
  yield
  const oil = yield* oilPatchSteps(pending, track)
  group.add(...pending.children)
  const bursts = itemBursts(track, colors, light)
  const gates = shiftLights(track, light)
  const signatures = traitLights(track, light)
  function event(e, car) {
    gates.event(e, car)
    bursts.event(e, car)
  }
  const flights = Array.from({ length: 48 }, flight)
  const pose = new T.Object3D()
  let frame = 0
  function draw(p, t) {
    const color = colors[p.type]
    if (!color) return
    const q = track.sample(p.s, p.x, p.route)
    const rate = q.rate ?? 1
    const incline = Math.atan2(Math.tan(q.pitch), Math.max(0.6, 1 - q.curvature * p.x))
    const phase = t * 6 + p.id * 1.7
    pose.position.set(q.x, q.y, q.z)
    pose.rotation.set(incline, -q.heading, 0, 'YXZ')
    pose.updateMatrix()
    light.orient(pose.matrix)
    if (p.type === 'slick') {
      oil.draw(p, rate)
      const pulse = 0.44 + 0.25 * sin(phase)
      for (let i = 0; i < 3; i++) {
        const u = (phase / (PI * 3) + i / 3) % 1
        const x = sin(p.id + i * 19) * 1.32,
          z = cos(i * 5 + p.id) * 2.22
        const a = sin(u * PI) * pulse
        light.arc(color, a, 0.09 + u * 0.4, 0.073, 0.079, 1.7 * i + u * 2, 4.1, 0, x, z)
        light.glow(color, a, x, 0.085, z, 0.37, 0.24, true)
      }
      return
    }
    if (p.type === 'mine') {
      const beat = 0.5 + 0.5 * sin(phase * (p.life < 1 ? 3 : 1.2))
      light.floor(null, 0.81, 1.82, 1.82)
      light.floor(color, 0.43, 2.42, 2.42)
      for (let i = 0; i < 3; i++)
        light.arc(color, 0.64 + beat * 0.32, 1.35, 0.09, 0.21, (i * 2 * PI) / 3 - t * 2.7, 1.66, 0.05)
      light.glow(color, 0.58 + 0.25 * beat, 0, 0.889, 0.18, 1.31, 0.79, true)
      light.glow(white, 0.39 * beat, 0, 0.943, 0.16, 0.29)
      models.push(p.type, pose.matrix)
      return
    }
    let state = null,
      available = null
    for (const slot of flights) {
      if (slot.id === p.id && slot.frame === frame - 1) {
        state = slot
        break
      }
      if (slot.frame !== frame && (!available || slot.frame < available.frame)) available = slot
    }
    if (!state) {
      state = available
      if (!state) return
      state.id = p.id
      state.size = state.drift = 0
    } else if (!p.vx && p.v && state.route === p.route) {
      const ds = track.gap(p.s - state.s) * rate
      if (ds > 0.05) {
        const radial = clamp((p.x - state.x) / ds, -0.09, 0.09)
        state.drift += (radial - state.drift) * Math.min(1, ds * 0.22)
      }
    }
    state.s = p.s
    state.x = p.x
    state.route = p.route
    state.frame = frame
    const disc = p.type === 'wave',
      volley = p.type === 'volley',
      dart = p.type === 'siphon'
    const back = p.v < 0
    const drift = p.vx ? Math.atan2(p.vx, Math.abs(p.v)) : state.drift
    const h = disc ? 0.63 : volley ? (p.vx ? 0.82 : 1.21) : dart ? 1.16 : 1.03
    light.floor(null, 0.5, disc ? 2.77 : 1.12, disc ? 2.52 : 1.84)
    light.floor(color, 0.31, disc ? 3.38 : 1.6, disc ? 3.4 : 2.24, 0.35)
    pose.position.y += h + 0.054 * sin(phase)
    pose.rotation.set(
      (back ? -incline : incline) + 0.004 * cos(phase),
      -q.heading - (back ? PI : 0) - drift,
      0,
      'YXZ'
    )
    pose.updateMatrix()
    if (disc) {
      trace(state, pose, 0.63, 1.42, 0.32, 3.1, color, light)
      light.orient(pose.matrix)
      light.arc(color, 0.68, 1.74, 0, 0.46)
      light.glow(color, 0.71, 0, 0.18, 0, 2.23, 0.73, true)
      pose.rotateY(t * 5.8)
    } else {
      const tail = volley ? 0.615 : dart ? 0.837 : 0.946
      trace(
        state,
        pose,
        tail,
        dart ? 0.19 : 0,
        volley ? 0.28 : dart ? 0.21 : 0.44,
        dart ? 8.6 : volley ? 4.8 : 6.8,
        color,
        light
      )
      light.orient(pose.matrix)
      const r = (volley ? 0.78 : 1.07) + 0.07 * sin(phase * 5)
      light.glow(color, 0.68, 0, 0, tail, 1.23 * r, 0.88 * r, true)
      light.glow(white, 0.49, 0, 0, tail + 0.03, 0.29 * r, 0.29 * r)
      light.ray(color, 0.68, 0, 0, tail, 0, 0, tail + 2.7 * r, 0.86 * r)
      if (dart) pose.rotateZ(t * 6.3)
      if (volley) pose.rotateZ(-4.1 * drift + 0.055 * sin(phase))
      if (p.type === 'bolt') pose.rotateZ(t * 1.9)
    }
    pose.updateMatrix()
    models.push(p.type, pose.matrix)
  }
  function update(dt, time, race, me, calm, cars) {
    frame++
    models.begin()
    oil.begin()
    light.begin()
    for (const p of race.projectiles) {
      const d = track.gap(p.s - me.s)
      if (d >= -12 && d <= 200 && p.life > 0) draw(p, time)
    }
    bursts.update(dt, race, me, calm)
    gates.update(dt, race, me, calm)
    signatures(time, race, me, calm, cars)
    models.end()
    oil.end()
    light.end()
  }
  function dispose() {
    models.dispose()
    oil.dispose()
    light.dispose()
  }
  function reset() {
    // Do not draw a ribbon from the old frame after a seek.
    frame++
    bursts.reset()
    gates.reset()
  }
  return { event, update, reset, dispose }
}
