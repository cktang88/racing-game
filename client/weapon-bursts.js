import * as T from 'three'
import { TUNE } from '../shared/tuning.js'

const { sin, cos, PI } = Math
const TAU = 2 * PI
const white = new T.Color(0xfff7ed)
const ease = t => 1 - (1 - t) ** 3
const clamp = t => Math.min(1, Math.max(0, t))

function duration(type, item) {
  if (type === 'pickup') return 0.34
  if (type === 'block') return 0.38
  if (type === 'hit') return item === 'siphon' ? 0.52 : 0.41
  if (item === 'pulse') return 0.39
  return item === 'hop' ? 0.46 : 0.32
}

// The authoritative event has already settled the hit, shield and charge.
// Feedback can catch up to the displayed chassis without predicting a strike.
export function itemBursts(track, colors, light) {
  const pending = Array.from({ length: 32 }, () => ({ life: 0 }))
  let next = 0
  const pose = new T.Object3D()
  const source = new T.Vector3()
  function event(e, car) {
    const item = e.item,
      type = e.type
    if (!car || !Object.hasOwn(colors, item)) return
    if (type !== 'use' && type !== 'pickup' && type !== 'block' && type !== 'hit') return
    const b = pending[next]
    next = (next + 1) % pending.length
    b.car = car
    b.item = item
    b.type = type
    b.attacker = e.attacker
    b.s = e.s ?? car.s
    b.x = e.x ?? car.x
    b.route = e.route ?? car.route
    b.age = 0
    b.color = colors[type === 'block' ? 'shield' : item]
    b.life = duration(type, item)
    b.land = type === 'use' && item === 'hop'
  }
  function frame(q, lift, yaw) {
    pose.position.set(q.x, q.y + lift, q.z)
    pose.rotation.set(q.pitch, -q.heading - yaw, 0, 'YXZ')
    pose.updateMatrix()
    light.orient(pose.matrix)
  }
  function collect(c, t, battery) {
    const f = ease(t),
      a = sin(PI * t)
    const r = battery ? 1.56 : 2.58 - 1.45 * f
    const count = battery ? 14 : 9
    for (let i = 0; i < count; i++) {
      const k = (i * TAU) / count + t * (battery ? 0.56 : 1.8)
      const h = 0.24 + f * (1.12 + 0.73 * sin(i * 39))
      const x = cos(k) * r,
        z = sin(k) * r
      light.ray(
        c,
        a,
        x,
        h,
        z,
        x * (battery ? 1 : 1.31),
        h - (battery ? 1.16 : 0.49),
        z * (battery ? 1 : 1.31),
        battery ? 0.22 : 0.14
      )
      light.glow(c, a, x, h, z, 0.19, 0.23, true)
    }
    light.arc(c, 0.74 * a, r, 0.26 + 0.58 * f, 0.21)
  }
  // Catch lights sweep along the driver’s flanks and meet the rear
  // bodywork. Keep the colour on the near side of the wing, especially
  // from a low chase camera. All strokes share the item light atlas.
  function catchLights(c, t) {
    const fade = sin(PI * t)
    light.floor(c, 0.71 * fade, 2.47, 2.1, 1.13)
    for (let side = -1; side <= 1; side += 2) {
      for (let row = 0; row < 2; row++) {
        const f = clamp((t - row * 0.12) * 1.14)
        const a = sin(PI * f)
        if (a < 0.005) continue
        const start = Math.max(0, f - 0.46)
        let x0, y0, z0
        for (let i = 0; i <= 9; i++) {
          const k = i / 9
          const u = start + (f - start) * k
          const x = side * (1.1 + 1.23 * sin(0.54 + 2.58 * u) + row * 0.16)
          const y = 0.28 + 0.68 * u + 0.15 * row + 0.2 * sin(PI * (u + row * 0.28))
          const z = -1.22 + 3.64 * sin(u * 1.55) - 0.23 * row
          const width = (row ? 0.1 : 0.22) * (0.44 + 0.56 * k)
          if (i)
            light.segment(
              c,
              a * (k - 1 / 9),
              a * k,
              x0,
              y0,
              z0,
              side * width,
              width,
              0,
              x,
              y,
              z,
              side * width,
              width,
              0
            )
          x0 = x
          y0 = y
          z0 = z
        }
        light.glow(c, a, x0, y0, z0, 0.84, 0.65, true)
        light.glow(white, 0.86 * a, x0, y0, z0, 0.21, 0.19, true)
      }
    }
  }
  function blast(c, t) {
    const fade = 1 - t * t
    const r = 1.52 + (TUNE.pulse - 1.52) * (1 - (1 - t) ** 2)
    light.arc(c, fade, r, 0.21, 0.42 + 0.38 * t)
    light.arc(c, fade * 0.61, r - 0.53, 0.24, 0.53, 0, TAU, 0.94)
    light.arc(c, fade * 0.72, r * 0.78, 0.09, 0.25)
    for (let i = 0; i < 20; i++) {
      const k = (i * TAU) / 20,
        x = cos(k),
        z = sin(k)
      light.ray(c, fade, r * x, 0.47, r * z, (r - 2.5) * x, 0.59, (r - 2.5) * z, 0.26)
      if (i % 3 === 0) light.glow(c, fade, r * x, 0.38, r * z, 1.1, 0.72, true)
    }
  }
  function launch(b, t) {
    const item = b.item,
      c = b.color
    const f = ease(t),
      a = 1 - t
    if (item === 'pulse') blast(c, t)
    else if (item === 'cell') collect(c, t, true)
    else if (item === 'hop' || item === 'landing') {
      const up = item === 'hop'
      light.arc(c, a, 1.18 + f * 2.33, 0.21, 0.38)
      light.arc(c, a * 0.68, 1.1 + f * 1.58, 0.09, 0.46, 0, TAU, 0.42)
      for (let i = 0; i < 13; i++) {
        const k = (i * TAU) / 13,
          x = cos(k),
          z = sin(k)
        light.ray(c, a, x * (1.33 + f), up ? f * 2.4 : 0.48, z * (1.33 + f), x * 1.42, 0.11, z * 1.42, 0.24)
      }
    } else if (item === 'phase' || item === 'shield') {
      const r = item === 'phase' ? 1.54 : 2.19
      for (let i = 0; i < 3; i++)
        light.arc(c, a, r * (0.81 + f * 0.29), 0.11 + f * 1.47, 0.23, (i * TAU) / 3 + t * 3, 1.76, 0.29)
    } else if (item === 'turbo') {
      for (let s = -1; s <= 1; s += 2) {
        light.glow(c, a, s * 0.86, 0.49, 2.23, 1.36, 0.73, true)
        light.ray(c, a, s * 1.08, 0.48, 1.42, s * 1.37, 0.48, 4.34 + t, 0.53)
        light.ray(white, a * 0.8, s * 0.86, 0.46, 2.08, s * 0.96, 0.41, 3.95, 0.24)
      }
    } else {
      const rear = item === 'mine' || item === 'wave' || item === 'slick'
      const z = rear ? 2.42 : -2.28
      light.glow(c, a, 0, 0.91, z, 2.18, 1.42, true)
      for (let i = 0; i < 9; i++) {
        const k = (i * TAU) / 9,
          x = cos(k),
          y = sin(k)
        light.ray(
          c,
          a,
          x * (0.52 + f * 0.7),
          0.88 + y * 0.49,
          z,
          x * 1.98,
          0.91 + y * 0.88,
          z * (1 + f * 0.5),
          0.19
        )
      }
    }
  }

  // A moving charge follows a short arc from the victim to the shooter.
  // Stop the link at a route boundary instead of threading it through a wall.
  function transfer(b, race, t) {
    const v = b.car
    let a
    for (const c of race.cars)
      if (c.id === b.attacker) {
        a = c
        break
      }
    if (!a || a.route !== v.route || Math.abs(track.gap(v.s - a.s)) > 115) return
    const target = track.sample(a.s, a.x, a.route)
    const from = source.copy(pose.position)
    const dx = target.x - from.x,
      dz = target.z - from.z,
      dy = target.y + (a.lift || 0) - from.y
    const h = Math.min(2.5, Math.hypot(dx, dz) * 0.077)
    const ux = cos(target.heading),
      uz = sin(target.heading)
    light.orient()
    let px = from.x,
      py = from.y + 0.94,
      pz = from.z,
      alpha = 0
    for (let i = 1; i <= 24; i++) {
      const u = i / 24,
        lobe = sin(PI * u)
      const wave = sin(u * 16 - t * 21) * lobe * 0.43
      const x = from.x + dx * u + ux * wave,
        y = from.y + 0.94 + dy * u + h * lobe,
        z = from.z + dz * u + uz * wave
      const end = clamp(1 - Math.abs(u - 1.55 * t + 0.16) * 3.25)
      light.segment(
        b.color,
        alpha,
        end,
        px,
        py,
        pz,
        ux * 0.26,
        0,
        uz * 0.26,
        x,
        y,
        z,
        ux * 0.26,
        0,
        uz * 0.26
      )
      light.segment(b.color, alpha, end, px, py, pz, 0, 0.26, 0, x, y, z, 0, 0.26, 0)
      if (end > 0.88) {
        pose.position.set(x, y, z)
        pose.rotation.set(0, -target.heading, 0)
        pose.updateMatrix()
        light.orient(pose.matrix)
        light.glow(b.color, end, 0, 0, 0, 0.98, 0.83, true)
        light.glow(white, end * 0.76, 0, 0, 0, 0.25, 0.22)
        light.orient()
      }
      alpha = end
      px = x
      py = y
      pz = z
    }
    if (t > 0.56) {
      frame(target, a.lift || 0, 0)
      collect(b.color, (t - 0.56) / 0.44, true)
    }
  }
  function strike(b, t, race) {
    const c = b.color,
      blocked = b.type === 'block',
      siphon = !blocked && b.item === 'siphon'
    const f = ease(t),
      fade = (1 - t) ** 2
    const r = 0.94 + f * (blocked ? 1.71 : 2.32)
    light.arc(c, fade, r, 0.22, 0.41)
    light.glow(c, fade, 0, 0.95, 1.48, 2.6, 1.69, true)
    for (let i = 0; i < 17; i++) {
      const k = (i * TAU) / 17 + f * 0.51,
        x = cos(k) * r,
        z = sin(k) * r
      const y = 0.71 + (1.05 + 0.96 * sin(13 * i)) * f - 0.72 * t * t
      light.ray(c, fade, x, y, z, x * 0.71, y - 0.49, z * 0.71, 0.224)
      if (i % 2 === 0) light.glow(c, fade, x, y, z, 0.4, 0.26, true)
    }
    if (siphon) transfer(b, race, t)
  }
  function update(dt, race, me, calm) {
    for (const b of pending) {
      if (!b.life) continue
      const car = b.car
      const caught = b.type === 'pickup' && car === me && !calm
      const t = b.age / (caught ? 0.54 : b.life)
      b.age += dt
      if (t >= 1) {
        if (b.land && car.air) {
          if (b.age >= 1.65) b.life = 0
          continue
        }
        if (b.land) {
          b.land = false
          b.item = 'landing'
          b.life = 0.28
          b.age = 0
        } else b.life = 0
        continue
      }
      const fixed = b.type === 'use' && b.item === 'pulse'
      const s = fixed ? b.s : car.s
      const d = track.gap(s - me.s)
      if (d < -23 || d > 160) continue
      const q = track.sample(s, fixed ? b.x : car.x, fixed ? b.route : car.route)
      frame(q, fixed || b.item === 'hop' ? 0 : car.lift || 0, car.yaw || 0)
      if (b.type === 'pickup') {
        collect(b.color, t, false)
        if (caught) catchLights(b.color, t)
      } else if (b.type === 'use') launch(b, t)
      else strike(b, t, race)
    }
  }
  function reset() {
    for (const b of pending) {
      b.life = 0
      b.car = null
    }
    next = 0
  }
  return { event, update, reset }
}
