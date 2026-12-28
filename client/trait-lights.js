import { Color, Object3D } from 'three'
import { TUNE } from '../shared/tuning.js'
import { ink } from './power-ink.js'

const { sin, cos, PI, abs, min, max } = Math
const sides = [-1, 1]
const white = new Color(0xfffaf0)
const aqua = new Color(0x2deaff)
const violet = new Color(0x7455ff)
const scarlet = new Color(0xff270b)
const colours = Object.fromEntries(
  Object.entries(ink).map(([id, tint]) => [id, new Color(tint).offsetHSL(0, 0, -0.12)])
)

// The light sheet lives in the same pass as items. Draw only the active
// portion of a trait. Each motif stays below the back glass or outboard of
// the tyres, so it can't mask a warning or a rival's brake lights.
export function traitLights(track, light) {
  const pose = new Object3D()
  const { segment, glow, arc, ray } = light

  // Tapered bands like light painting on a long exposure. A loose trailing
  // edge follows the direction of travel rather than the angle of the car.
  function plume(col, a, x, y, z, dx, dy, dz, width, curl) {
    let px = x,
      py = y,
      pz = z,
      w = width,
      opacity = a
    for (let i = 1; i <= 7; i++) {
      const t = i / 7
      const xx = x + t * dx + curl * t * (1 - t)
      const yy = y + t * dy + 0.09 * sin(t * PI)
      const zz = z + t * dz
      const r = width * (1 - t * t)
      const alpha = a * (1 - t * t)
      segment(col, opacity, alpha, px, py, pz, 0, w, 0, xx, yy, zz, 0, r, 0)
      px = xx
      py = yy
      pz = zz
      w = r
      opacity = alpha
    }
  }
  function skates(id, col, a, time, c) {
    for (const h of sides) {
      const sway = sin(5.1 * time + h)
      if (id === 'flow') {
        const drift = 3.6 * sin(c.yaw)
        for (let i = 0; i < 2; i++) {
          const x = h * (1.01 + 0.14 * i)
          const f = 0.1 * sin(5.3 * time + i * 2.2 + h)
          plume(
            i ? violet : col,
            a,
            x,
            0.19 + i * 0.27,
            1.35,
            h * (0.53 + 0.29 * i) + drift,
            0.2 + f,
            3.8 - i * 0.42,
            0.26 - i * 0.11,
            h * (1.1 + f)
          )
        }
        glow(aqua, a * 0.77, h * 1.25, 0.29, 1.76, 0.7, 0.46, true)
      } else if (id === 'pack') {
        // Feathered twin fins sweep back from the front arches.
        for (let i = 0; i < 3; i++) {
          const x = 1.02 + i * 0.06
          const z = -0.93 + 0.87 * i
          const top = 0.71 + 0.065 * sway - 0.13 * i
          segment(
            i === 1 ? scarlet : col,
            a * 0.34,
            a,
            h * x,
            0.28,
            z,
            0,
            0.025,
            0,
            h * (x + 0.34),
            top,
            z + 2.1,
            0,
            0.18,
            0
          )
          ray(col, a, h * (x + 0.32), top, z + 2, h * (x + 0.63), top + 0.23, z + 2.71, 0.2)
        }
        glow(col, 0.8 * a, h * 1.39, 0.58, 2.08, 0.95, 0.45, true)
      } else if (id === 'clean') {
        const z = 1.88 + 0.44 * sway
        plume(col, a, h * 1.12, 0.28, -0.5, h * 0.23, 0.03, 5.0, 0.096, 0)
        plume(aqua, 0.64 * a, h * 1.13, 0.49, 0.4, h * 0.11, 0.13, 3.7, 0.068, 0)
        glow(white, a * 0.85, h * 1.23, 0.38, z, 0.54, 0.32, true)
      } else if (id === 'pass') {
        for (let i = 0; i < 3; i++) {
          plume(
            i === 1 ? white : col,
            a * (1 - i * 0.15),
            h * 1.15,
            0.64,
            0,
            h * (0.32 + i * 0.21),
            0.48 - i * 0.35,
            4.3 - i * 0.44,
            0.19 - i * 0.034,
            h * 0.74
          )
        }
        glow(col, a, h * 1.52, 0.72, 1.88, 1.12, 0.62, true)
      } else {
        // The elastic bends pull tight while primed, then spring away.
        const ready = !c.powerTimer
        const push = ready ? 0.1 : 0.8
        plume(col, a, h * 1.18, 0.42, -1.55, h * push, 0.22, 5, 0.2, h * 1.8)
        segment(
          white,
          a * 0.8,
          a * 0.25,
          h * (1.18 + push),
          0.64,
          3.45,
          0,
          0.06,
          0,
          h * 0.22,
          0.21,
          ready ? 3.95 : 2.67,
          0,
          0.085,
          0
        )
        glow(col, a, h * (1.18 + push), 0.64, 3.45, 0.75, 0.55, true)
      }
    }
  }
  function sidewash(id, col, a, time, c) {
    const sign = c.x < 0 ? -1 : 1
    for (const h of sides) {
      if (id === 'apex') {
        if (h !== sign) continue
        const rot = h === 1 ? -0.92 : PI - 0.92
        const f = sin(6 * time)
        const core = 1.97 + f * 0.09
        arc(col, a, core, 0.083, 0.21, rot, 1.84, 0.095, -0.5 * h)
        arc(scarlet, a * 0.84, core + 0.31, 0.054, 0.12, rot + 0.23, 1.38, 0.16, -0.5 * h)
        plume(col, a, 1.2 * h, 0.5, 0, 0.43 * h, 0.31, 3.52, 0.24, h * 1.45)
        glow(col, a, 1.63 * h, 0.52, 1.2, 0.84, 0.43, true)
      } else if (id === 'pursuit') {
        // A pair of rearward moving chevrons under each sill.
        for (let j = 0; j < 3; j++) {
          const f = (time * 0.81 + j / 3) % 1
          const x = 1.36 * h
          const z = -1.88 + f * 5
          const k = a * sin(f * PI)
          segment(col, k, k * 0.19, x, 0.32, z, h * 0.096, 0, 0, 1.91 * h, 0.08, z + 0.79, h * 0.21, 0, 0)
          segment(aqua, k, k * 0.21, x, 0.32, z, h * 0.096, 0, 0, 1.07 * h, 0.61, z + 0.68, h * 0.12, 0.07, 0)
          glow(col, k * 0.9, x, 0.31, z, 0.52, 0.28, true)
        }
      } else if (id === 'trail') {
        for (let j = 0; j < 7; j++) {
          const f = (time * 1.53 + 0.237 * j + h * 0.023 + 1) % 1
          const x = h * (1.04 + f * (0.81 + 0.41 * sin(j * 73)))
          const y = 0.13 + sin(PI * f) * (0.37 + 0.28 * cos(13 * j))
          const z = 1.34 + f * 2.43
          ray(j % 2 ? col : white, a * (1 - f), x, y, z, x + h * 0.19, y + 0.16, z + 0.62, 0.16)
        }
        plume(col, a, h * 1.1, 0.18, 0.66, h * 0.44, 0.2, 3, 0.24, h * 0.2)
      } else if (id === 'magnet') {
        for (let j = 0; j < 2; j++) {
          const f = (time * 1.85 + j / 2) % 1
          const charge = h === 1 ? col : aqua
          const k = a * sin(f * PI)
          const r = 2.56 - f * 1.48
          arc(charge, k, r, 0.33, 0.24, (h < 0 ? PI : 0) - 0.93, 1.86, 0.14)
          glow(charge, k, h * r, 0.42, 0.17, 0.81, 0.56, true)
        }
      } else if (id === 'mimic') {
        for (let j = 0; j < 2; j++) {
          const f = (time * 0.7 + j / 2) % 1
          const k = a * sin(f * PI)
          const x = h * (1.17 + 0.53 * f)
          const y = 0.29 + 0.45 * f
          const z = 1.2 + 1.13 * f
          // Half a duplicate taillamp and roofline on each side.
          const next = j === 0 ? col : violet
          segment(next, k, k, x, y, z, 0, 0.08, 0, x, y + 0.5, z, 0.12 * h, 0, 0)
          segment(next, k, k * 0.44, x, y + 0.5, z, 0, 0.15, 0, x - 1.06 * h, y + 0.62, z + 0.3, 0, 0.06, 0)
          segment(next, k, k * 0.41, x, y + 0.5, z, 0, 0.15, 0, x - 0.25 * h, y + 0.49, z - 3.51, 0, 0.07, 0)
          glow(next, k, x, y + 0.48, z, 0.83, 0.45, true)
        }
      }
    }
  }
  function discharge(id, col, a, time, calm) {
    if (id === 'aegis') {
      for (let i = 0; i < 8; i++) {
        const q = (i * PI) / 4 + 0.63 * time
        const x = 1.61 * cos(q),
          z = 2.7 * sin(q)
        const k = (0.82 + 0.18 * cos(3 * time + i)) * a
        for (let j = 0; j < 6; j++) {
          const a0 = PI * (0.5 + j / 3),
            a1 = a0 + PI / 3
          const r = 0.37
          segment(
            col,
            k,
            k,
            x - r * sin(q) * cos(a0),
            0.72 + r * sin(a0),
            z + r * cos(q) * cos(a0),
            0,
            0.074,
            0,
            x - r * sin(q) * cos(a1),
            0.72 + r * sin(a1),
            z + r * cos(q) * cos(a1),
            0,
            0.074,
            0
          )
        }
      }
      return
    }
    const up = id === 'vault'
    const hit = id === 'sting'
    for (let j = 0; j < 2; j++) {
      const f = (time * 1.3 + j * 0.5) % 1
      const r = hit ? 3.23 - f * 2.09 : 1.29 + f * (up ? 2.3 : 1.94)
      const k = sin(PI * f) * a
      arc(j ? col : hit ? scarlet : white, k, r, 0.081, 0.24, -0.18, PI + 0.36, up ? 0.31 : 0.05)
    }
    for (let j = 0; j < (calm ? 4 : 10); j++) {
      const theta = (PI * (j + 0.5)) / (calm ? 4 : 10)
      const f = (time * (up ? 1.3 : 1.88) + j * 0.42) % 1
      const k = a * sin(f * PI)
      const r = 1.74 + (hit ? 1 - f : f) * 1.34
      const x = cos(theta),
        z = sin(theta)
      const y = 0.19 + f * (up ? 1.19 : 0.49)
      const trail = r + (hit ? 0.77 : up ? 0.12 : 0.92)
      ray(
        j % 3 ? col : white,
        k,
        x * r,
        y,
        z * r,
        x * trail,
        y + (up ? 0.61 : hit ? 0.4 : -0.12),
        z * trail,
        0.19
      )
      glow(col, k * 0.84, x * r, y, z * r, 0.48, 0.38, true)
    }
  }
  // Live Wire draws energy from exactly one car, the closest one on
  // this road using thrust. Keep the line low and use the actual road
  // height, even if a crest hides part of it.
  function relay(c, race, a, time, calm) {
    let target
    const rate = c.route ? track.sample(c.s, 0, c.route).rate : 1
    let dist = 19 ** 2
    for (const r of race.cars) {
      if (r === c || !r.boosting || r.route !== c.route || r.finish != null) continue
      const d = (track.gap(r.s - c.s) * rate) ** 2 + (c.x - r.x) ** 2
      if (d < dist) {
        target = r
        dist = d
      }
    }
    if (!target) return
    const delta = track.gap(target.s - c.s)
    const steps = calm ? 6 : 12
    light.orient()
    for (const h of sides) {
      let x, y, z, k
      for (let j = 0; j <= steps; j++) {
        const t = j / steps
        const pulse = 0.5 + 0.5 * cos((t + time * 1.6) * 2 * PI)
        const weight = a * (0.42 + pulse * 0.56)
        const offset = 1.19 + sin(PI * t) * (0.45 + 0.24 * sin(j * 43 + time * 12))
        const p = track.sample(c.s + delta * t, c.x + (target.x - c.x) * t + h * offset, c.route)
        const height =
          p.y +
          0.32 +
          c.lift * (1 - t) +
          target.lift * t +
          sin(PI * t) * (0.3 + 0.23 * cos(j * 73 + time * 12))
        if (j)
          segment(
            h === 1 ? colours.relay : aqua,
            k,
            weight,
            x,
            y,
            z,
            0,
            0.126,
            0,
            p.x,
            height,
            p.z,
            0,
            0.126,
            0
          )
        x = p.x
        y = height
        z = p.z
        k = weight
      }
    }
  }
  return function draw(time, race, me, calm, cars) {
    for (let i = 0; i < race.cars.length; i++) {
      const c = race.cars[i],
        id = c.power
      if (!c.active || c.finish != null || c.v < 10 || id === 'swap' || (cars && !cars[i]?.visible)) continue
      const d = track.gap(c.s - me.s)
      if (d < -3 || d >= 68) continue
      const col = colours[id]
      if (!col || c.phase || c.hit || c.crash || c.gate) continue
      const ready = id === 'sling' && c.meter >= 1 && !c.powerCooldown
      if ((id === 'flow' && !c.driftTime) || (id === 'aegis' && !c.shield)) continue
      if (TUNE[id]?.burst && !ready && !(id === 'trail' && c.muddy) && !(c.turbo && c.boosting)) continue
      if ((id === 'pursuit' || id === 'relay') && c.boost >= 100) continue
      const strength = c === me ? 1 : min(0.88, (68 - d) * 0.04)
      const timer = c.powerTimer > 0 ? min(1, c.powerTimer * 5) : 1
      const a = (calm ? 0.56 : 0.94) * strength * timer * min(1, max(0, (c.v - 10) * 0.07))
      if (a < 0.01) continue
      const t = calm ? 0.18 : time + i * 0.37
      if (cars) {
        cars[i].updateMatrix()
        light.orient(cars[i].matrix)
      } else {
        const p = track.sample(c.s, c.x, c.route)
        pose.position.set(p.x, p.y + (c.lift || 0), p.z)
        pose.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
        pose.rotateY(-(c.yaw || 0))
        pose.updateMatrix()
        light.orient(pose.matrix)
      }
      if (!c.air) light.floor(col, a * 0.52, 2.9, 3.62, 0.45)
      if (id === 'relay') {
        for (const h of sides) {
          const k = 0.82 + 0.16 * cos(8 * t)
          glow(col, a * k, h * 1.17, 0.57, 1.65, 0.96, 0.7, true)
          ray(white, a * k, h * 1.17, 0.57, 1.65, h * 1.58, 0.31, 2.92, 0.18)
        }
        if (c === me || d < 26) relay(c, race, a, t, calm)
      } else if (id === 'pack' || id === 'sling' || id === 'pass' || id === 'clean' || id === 'flow')
        skates(id, col, a, t, c)
      else if (id === 'vault' || id === 'rebound' || id === 'sting' || id === 'aegis')
        discharge(id, col, a, t, calm)
      else sidewash(id, col, a, t, c)
    }
  }
}
