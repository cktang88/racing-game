import { Color, MathUtils } from 'three'
import { tail as trikeTail, taper, tailY, tailZ, tailX, aeroMount } from './trike.js'
import { circuitHeight, circuitDrop } from './car-circuit.js'
import { raised } from './lift-layout.js'
import { rearRubber } from './impact-skids.js'
import { bodyId, coachwork, exhaustFor, lampsFor } from './coachwork.js'
import { onCourse } from './run-out.js'
import { tailKits } from './aero-layout.js'

const { sin, cos, max, abs } = Math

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
  const circuit = car.chassis === 'circuit'
  const high = car.chassis === 'lift'
  const hover = car.chassis === 'hover'
  const rise = high ? raised.rise : hover ? 0.289 : 0
  const shell = bodyId(car.model, car.chassis)
  const body = coachwork[shell] || coachwork.pack
  const [lampHeight, lampDepth] = lampsFor(shell)
  const rear = trike ? tailZ(lampDepth) : lampDepth
  const lamp = trike ? tailY(lampHeight) : lampHeight + rise
  const half = trike ? trikeTail.width : 1
  const coupe = shell === 'flow'
  const interceptor = shell === 'pursuit'
  const tail = trike ? tailY(0.15) : 0.184 + rise
  const single = shell === 'formula'
  const edge = single ? 0.185 : 0.926 * half
  const blade = car.aero === 'wing'
  const fin = car.aero === 'fin'
  if (car.aero !== 'clean') {
    const kit = tailKits[car.aero]
    const wing = body.shadowWing?.[car.aero]
    const height = kit?.top ?? wing?.[0] ?? (blade ? 1.91 : fin ? 1.39 : coupe ? 1.465 : 1.21)
    const span = kit?.span ?? wing?.[1] ?? (blade ? 1.247 : coupe ? 1.11 : 0.981)
    const depth = kit?.depth ?? lampDepth - (wing?.[2] ?? 0.153)
    const mount = aeroMount(body, car.aero, trike)
    // Only the original wagon Sky dimensions include the roof mount.
    // Undo it once so every kit follows its frame in the same units.
    const base = body.roofWing && blade ? aeroMount(body, car.aero, false) : null
    const sy = mount?.height ?? 1
    const drop = circuit && body.roofWing ? circuitDrop(car.model) : 0
    const h = rise - drop + (mount?.rise ?? 0) + (sy * (height - (base?.rise ?? 0))) / (base?.height ?? 1)
    const w = span * (mount?.width ?? 1)
    const z =
      (mount?.offset ?? 0) + ((mount?.length ?? 1) * (depth - (base?.offset ?? 0))) / (base?.length ?? 1)
    if (kit?.gap) {
      for (const s of [-1, 1]) {
        const x = s * kit.gap * (mount?.width ?? 1)
        strip(
          [
            [x, h - 0.46 * sy, z],
            [x, h - 0.39 * sy, z + 0.07]
          ],
          [
            [s * w, h - 0.08 * sy, z],
            [s * w, h, z + 0.07]
          ],
          0.095
        )
      }
    } else if (!fin) strip(pair(w, h - 0.095, z - 0.09), pair(w, h + 0.054, z + 0.08), 0.095)
    const support = kit?.gap ? h - 0.42 * sy : h
    for (const sign of [-1, 1]) {
      const x = sign * w * (fin ? 0.94 : 0.46)
      strip(
        [
          [x - 0.045, lamp, z - 0.17],
          [x + 0.045, lamp, z - 0.17]
        ],
        [
          [x - 0.064, support, z],
          [x + 0.064, support, z]
        ],
        0.11
      )
    }
  }
  if (body.roof) {
    const crown = body.roof.reduce((a, b) => (a[1] > b[1] ? a : b))
    const [z, h, , w] = body.roof.at(-1)
    const t = trike ? taper(z) : 0
    const height = y => (circuit ? circuitHeight(car.model, y) : y)
    const base = pair(tailX(w, t), height(MathUtils.lerp(h, tailY(h), t)) + rise, trike ? tailZ(z) : z)
    strip(base, pair(crown[2], height(crown[1]) + rise, crown[0]), 0.032)
  } else strip(pair(edge * 0.79, 0.96 + rise, 0.89), pair(0.57, 1.277 + rise, 0.35), 0.032)
  const shape = body.profile
  for (const side of [-1, 1]) {
    let prev
    for (const index of [0, 4, 7, shape.length - 4, shape.length - 1]) {
      const [z, w, , top] = shape[index]
      const dz = trike ? tailZ(z) : z
      const t = trike ? taper(z) : 0
      const x = side * tailX(w, t)
      const now = [
        [x * 0.95, MathUtils.lerp(0.183, tailY(0.183), t) + rise, dz],
        [x, MathUtils.lerp(top, tailY(top), t) + rise, dz]
      ]
      if (prev) strip(prev, now, side > 0 ? 0.26 : 0.18)
      prev = now
    }
  }
  if (single) {
    strip(pair(0.91, 0.151, -0.64), pair(0.58, tail, rear - 0.043), 0)
    strip(pair(0.99, 0.168, -2.42), pair(0.97, 0.244, -2.02), 0.11)
  } else strip(pair(0.86, 0.145 + rise, -2.15), pair(0.89 * half, tail, rear - 0.043), 0)
  const sill = pair(edge * 0.89, tail, rear - 0.042)
  const bumper = pair(edge, tail + (trike ? 0.13 : 0.21), rear + 0.009)
  strip(sill, bumper, 0.024)
  strip(bumper, pair(edge * 1.04, lamp - 0.066, rear), interceptor ? 0.045 : 0.167)
  strip(pair(edge * 1.04, lamp - 0.066, rear), pair(edge * 0.94, lamp + 0.157, rear - 0.069), 0.37)
  const pipes = exhaustFor(shell)
  for (const side of [-1, 1]) {
    const x = side * (single ? 0.067 : edge)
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
      const y = trike ? tailY(pipes.y) : pipes.y + rise
      const z = trike ? tailZ(pipes.z) : pipes.z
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
      const base = high ? raised.radius : 0.36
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
      if (car.route || car.phase > 0 || n === queue.length || !onCourse(car, me, track)) continue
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
