import { Color, Object3D } from 'three'
import { GATE, gateTarget } from '../shared/shiftgate.js'

const { sin, cos, PI } = Math
const blue = new Color(0x44edff)
const ultraviolet = new Color(0xa16aff)
const pearl = new Color(0xfff4ff)

// Twin split rings face up the road. The gap overhead leaves the rival
// and the next turn visible. All geometry joins the item lights batch.
export function shiftLights(track, light) {
  const pose = new Object3D()
  const flashes = Array.from({ length: 8 }, () => ({ age: 1 }))
  let cursor = 0
  function place(c) {
    const q = track.sample(c.s, c.x, c.route)
    pose.position.set(q.x, q.y + (c.lift || 0), q.z)
    pose.rotation.set(q.pitch, -q.heading - (c.yaw || 0), 0, 'YXZ')
    pose.updateMatrix()
    light.orient(pose.matrix)
  }
  function arc(colour, side, radius, z, angle, size, width, alpha, lean = 0) {
    let x, y, w, h
    const steps = 12
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const a = angle + u * size
      const k = width * (0.3 + 0.7 * sin(u * PI))
      const nx = side * cos(a),
        ny = sin(a)
      const px = nx * radius,
        py = 0.62 + ny * radius
      const dx = nx * k,
        dy = ny * k
      if (i)
        light.segment(colour, alpha, alpha, x, y, z + y * lean, w, h, 0, px, py, z + py * lean, dx, dy, 0)
      x = px
      y = py
      w = dx
      h = dy
    }
  }
  function portal(c, open, aiming, defending, calm) {
    place(c)
    const r = aiming ? 1.64 : 2.36 - open * 0.65
    const z = aiming ? 2.44 : 2.56 + open * 0.33
    const a = aiming ? 0.56 : calm ? 0.58 : 0.77 + 0.21 * open
    const rot = calm ? 0.22 : open
    for (const side of [-1, 1]) {
      const tint = defending ? ultraviolet : blue
      arc(tint, side, r, z, -0.24, 1.33, 0.2, a, -0.27)
      if (aiming) continue
      arc(defending ? blue : ultraviolet, side, r + 0.14, z, -0.18 + 0.54 * rot, 0.71, 0.1, a * 0.9, -0.27)
      arc(pearl, side, r, z, -0.24 + rot * 1.16, 0.18, 0.095, a, -0.27)
      const x = side * r * cos(-0.1 + rot * 1.16)
      const y = 0.62 + r * sin(-0.1 + rot * 1.16)
      light.glow(tint, 0.8 * a, x, y, z - y * 0.27, 1.12, 0.56, true)
      light.ray(tint, 0.55 * a, side * r, 0.61, z, side * r * 0.88, 0.24, -1.65, 0.22)
      light.arc(tint, a * 0.68, 2.41, 0.08, 0.23, side < 0 ? PI - 0.6 : -0.6, 1.2)
    }
    if (!aiming) light.floor(ultraviolet, 0.62, 3.6, 3.9)
  }
  // Travelling pairs of side lights connect the two drivers without
  // crossing the centre of the screen or the divider between branches.
  function bridge(from, to, progress) {
    for (let i = 0; i < 5; i++) {
      const u = (progress * 1.84 + i / 5) % 1
      const amplitude = sin(u * PI)
      const p = track.sample(from.s + (to.s - from.s) * u, from.x + (to.x - from.x) * u, from.route)
      pose.position.set(p.x, p.y, p.z)
      pose.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
      pose.updateMatrix()
      light.orient(pose.matrix)
      for (const side of [-1, 1]) {
        const x = side * (1.5 + amplitude * 0.4)
        light.ray(blue, 0.58 * amplitude, x, 0.42, -0.92, x + side * 0.12, 0.12, 0.64, 0.16)
        light.glow(ultraviolet, 0.8 * amplitude, x, 0.24, -0.62, 0.67, 0.44)
      }
    }
  }
  function event(e, car) {
    if (e.type !== 'gateCross' || !car) return
    const b = flashes[cursor++ % flashes.length]
    b.car = car
    b.other = e.target
    b.age = 0
  }
  function flash(c, t, back) {
    place(c)
    const fade = 1 - t
    const r = 1.21 + 2.3 * (1 - fade ** 3)
    for (const side of [-1, 1]) {
      const tint = back ? ultraviolet : blue
      arc(tint, side, r, 2.4, -0.12, 1.44, 0.42, fade)
      arc(pearl, side, r - 0.32, 2.58, -0.14, 1.042, 0.17, fade)
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 1.52 - 0.18
        const x = side * cos(a) * r,
          y = 0.52 + sin(a) * r
        const end = (back ? -1 : 1) * (2.8 + (i % 3) * 0.48)
        light.ray(i % 2 ? tint : pearl, fade, x, y, 1.66, x * 1.64, y * 1.32, end, 0.23)
      }
    }
    light.floor(back ? ultraviolet : blue, fade, 5, 6)
  }
  function update(dt, race, me, calm) {
    if (me.power === 'swap' && !me.gate) {
      const target = gateTarget(race, me, track)
      if (target) portal(target, 0, true, false, calm)
    }
    for (const c of race.cars) {
      if (!c.gate) continue
      const target = race.cars[c.gate - 1]
      if (!target || Math.abs(track.gap(c.s - me.s)) > 85) continue
      const progress = 1 - Math.min(1, c.powerTimer / GATE.cast)
      portal(c, progress, false, false, calm)
      portal(target, progress, false, true, calm)
      if (!calm && (me === c || me === target)) bridge(c, target, progress)
    }
    for (const b of flashes) {
      if (b.age >= 0.42) continue
      const t = b.age / 0.42
      b.age += dt
      if (calm || Math.abs(track.gap(b.car.s - me.s)) > 86) continue
      flash(b.car, t, false)
      const other = race.cars.find(c => c.id === b.other)
      if (other) flash(other, t, true)
    }
  }
  function reset() {
    for (const flash of flashes) {
      flash.age = 1
      flash.car = null
    }
    cursor = 0
  }
  return { event, update, reset }
}
