import { Color } from 'three'
import { bodyFor } from './car-curves.js'
import { rearRubber } from './impact-skids.js'
import { coachwork, exhaustFor, lampsFor } from './coachwork.js'

const { sin, cos, min, max, abs } = Math

// At the angle of the chase camera, the mirror shows the undertray, sill,
// wheel contact patches and the back of the car. Build those sections once
// from the vehicle's hard points. The water distorts them before compositing.
// Short surfaces can share a flat tint. No body material or second camera.
function vehicle(car) {
  const panels = []
  const strip = (a, b, paint, lamp = 0) => panels.push({ points: [a[0], a[1], b[1], b[0]], paint, lamp })
  const pair = (width, y, z) => [
    [-width, y, z],
    [width, y, z]
  ]
  const trike = car.chassis === 'trike'
  const high = car.chassis === 'lift'
  const hover = car.chassis === 'hover'
  const rise = high ? 0.31 : hover ? 0.289 : 0
  const body = coachwork[car.model]
  const [lampHeight, lampDepth] = lampsFor(car.model)
  const rear = trike ? 0.153 + lampDepth * 0.745 : lampDepth
  const lamp = trike ? 0.715 + lampHeight * 0.565 : lampHeight + rise
  const half = trike ? 0.66 : 1
  const coupe = car.model === 'flow'
  const interceptor = car.model === 'pursuit'
  const tail = trike ? 0.795 : 0.184 + rise
  const edge = 0.926 * half
  const blade = car.aero === 'wing'
  const fin = car.aero === 'fin'
  if (car.aero !== 'clean') {
    const wing = body?.shadowWing?.[car.aero]
    const height = wing?.[0] ?? (blade ? 1.91 : fin ? 1.39 : coupe ? 1.465 : 1.21)
    const span = wing?.[1] ?? (blade ? 1.247 : coupe ? 1.11 : 0.981)
    const roofMount = body?.mount != null
    const h = trike ? (roofMount ? 0.715 + 0.565 * height : 0.495 + height * 0.77) : height + rise
    const w = span * (trike ? (roofMount ? 0.69 : 0.793) : 1)
    const z = rear - (wing ? wing[2] * (trike ? 0.745 : 1) : 0.153)
    if (!fin) strip(pair(w, h - 0.095, z - 0.09), pair(w, h + 0.054, z + 0.08), 0.095)
    for (const sign of [-1, 1]) {
      const x = sign * w * (fin ? 0.94 : 0.46)
      strip(
        [
          [x - 0.045, lamp, z - 0.17],
          [x + 0.045, lamp, z - 0.17]
        ],
        [
          [x - 0.064, h, z],
          [x + 0.064, h, z]
        ],
        0.11
      )
    }
  }
  if (body?.roof) {
    const crown = body.roof.reduce((a, b) => a[1] > b[1] ? a : b)
    const [z, h, , w] = body.roof.at(-1)
    const base = pair(w * half, trike ? 0.715 + h * 0.565 : h + rise, trike ? 0.153 + z * 0.745 : z)
    strip(base, pair(crown[2], crown[1] + rise, crown[0]), 0.032)
  } else strip(pair(edge * 0.79, 0.96 + rise, 0.89), pair(0.57, 1.277 + rise, 0.35), 0.032)
  const shape = body?.profile ?? bodyFor(car.model)
  for (const side of [-1, 1]) {
    let prev
    for (const index of [0, 4, 7, shape.length - 4, shape.length - 1]) {
      const [z, w, , top] = shape[index]
      const dz = trike && z > 0.6 ? z - (z - 0.6) * 0.255 : z
      const ratio = trike ? min(1, max(0, (z - 0.49) / 1.461)) : 0
      const x = side * w * (1 - 0.34 * ratio)
      const now = [
        [x * 0.95, 0.183 + rise + 0.61 * ratio, dz],
        [x, top + rise + 0.317 * ratio, dz]
      ]
      if (prev) strip(prev, now, side > 0 ? 0.26 : 0.18)
      prev = now
    }
  }
  strip(pair(0.86, 0.145 + rise, -2.15), pair(0.89 * half, tail, rear - 0.043), 0)
  const sill = pair(edge * 0.89, tail, rear - 0.042)
  const bumper = pair(edge, tail + (trike ? 0.13 : 0.21), rear + 0.009)
  strip(sill, bumper, 0.024)
  strip(bumper, pair(edge * 1.04, lamp - 0.066, rear), interceptor ? 0.045 : 0.167)
  strip(pair(edge * 1.04, lamp - 0.066, rear), pair(edge * 0.94, lamp + 0.157, rear - 0.069), 0.37)
  const pipes = exhaustFor(car.model)
  for (const side of [-1, 1]) {
    const x = side * edge
    const a = interceptor ? 0.25 : coupe ? 0.36 : 0.12
    strip(
      [
        [x * a, lamp - 0.024, rear],
        [x * 0.93, lamp - 0.035, rear]
      ],
      [
        [x * a, lamp + 0.032, rear + 0.012],
        [x * 0.87, lamp + 0.08, rear + 0.018]
      ],
      0,
      1
    )
    for (const u of pipes.banks) {
      const d = u * side * half
      const y = trike ? 0.715 + pipes.y * 0.565 : pipes.y + rise
      const z = trike ? 0.153 + pipes.z * 0.745 : pipes.z
      const r = 0.059 * pipes.width * half
      strip(
        [
          [d - r, y - 0.054, z],
          [d + r, y - 0.054, z]
        ],
        [
          [d - r, y + 0.052, z],
          [d + r, y + 0.052, z]
        ],
        0,
        2
      )
    }
  }
  if (!hover) {
    const tires = rearRubber(car.chassis)
    for (const x of tires.x) {
      const width = tires.width * 0.56
      const base = high ? 0.46 : 0.36
      strip(
        [
          [x - width, 0.012, tires.z],
          [x + width, 0.012, tires.z]
        ],
        [
          [x - width, base, tires.z + base],
          [x + width, base, tires.z + base]
        ],
        0
      )
      strip(
        [
          [x - width, base, tires.z + base],
          [x + width, base, tires.z + base]
        ],
        [
          [x - width, base * 1.64, tires.z],
          [x + width, base * 1.64, tires.z]
        ],
        0
      )
    }
  }
  return panels
}

export function reflectTraffic(track, layer, draw) {
  const shapes = new Map()
  const tint = new Color()
  const queue = Array.from({ length: 8 }, () => ({ car: null, distance: 0 }))
  const local = Array.from({ length: 4 }, () => ({ x: 0, z: 0, h: 0 }))
  const entry = { local, face: { layer } }
  function paint(w, t, car) {
    const key = car.model + '/' + car.chassis + '/' + car.aero
    if (!shapes.has(key)) shapes.set(key, vehicle(car))
    const p = track.sample(car.s, car.x)
    const angle = p.heading + (car.yaw || 0)
    const u = cos(angle),
      v = sin(angle),
      slope = p.pitch + (car.tilt || 0)
    const cp = cos(slope),
      sp = sin(slope)
    const base = p.y + 0.026 + (car.lift || 0)
    tint.set(car.color ?? '#d9dfef')
    const peak = 0.09 + max(tint.r, tint.g, tint.b)
    for (const panel of shapes.get(key)) {
      let highest = -Infinity
      for (let i = 0; i < 4; i++) {
        const pt = panel.points[i]
        const z = cp * pt[2] + sp * pt[1]
        const r = local[i]
        w.project(p.x + u * pt[0] - v * z, base + cp * pt[1] - sp * pt[2], p.z + v * pt[0] + u * z, r)
        highest = max(highest, r.h)
      }
      if (highest < -0.06) continue
      const k = panel.paint / peak
      if (panel.lamp === 1) layer.tint(car.braking ? 1.53 : 0.79, 0.019, 0.021)
      else if (panel.lamp === 2) layer.tint(0.046, car.boosting ? 0.43 : 0.044, car.boosting ? 1.26 : 0.06)
      else layer.tint(0.004 + k * tint.r, 0.006 + k * tint.g, 0.014 + k * tint.b)
      draw(w, t, entry, 2)
    }
  }

  return function update(w, t, me, cars) {
    let n = 0
    for (const car of cars) {
      if (car.route || car.phase > 0 || n === queue.length) continue
      const ds = track.gap(car.s - w.s)
      if (ds < -12 || ds > 30 || abs(car.x - w.lane) > 7.5) continue
      const distance = track.gap(car.s - me.s)
      if (distance < -0.5 || distance > 53) continue
      // Stably draw nearer cars over the field without sorting race state.
      const slot = queue[n]
      slot.car = car
      slot.distance = distance
      let k = n++
      while (k && queue[k - 1].distance < distance) {
        queue[k] = queue[k - 1]
        k--
      }
      queue[k] = slot
    }
    for (let j = 0; j < n; j++) {
      paint(w, t, queue[j].car)
      queue[j].car = null
    }
  }
}
