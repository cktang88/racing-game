import { buttresses, groundcover, understorey } from './redwood-floor.js'
import * as T from 'three'
import { batches, frame, randomSource, tau } from './lido-batch.js'
import { courseTextures } from './textures.js'
import { SPIRE_SUN } from './daylight.js'
import { sunflecks, frondLight } from './spire-sunflecks.js'
import { leafEdges } from './leaf-edges.js'
import { stationBeacon } from './spire-beacon.js'
import { slideSteps } from './spire-slide.js'
import { CUT_WIDTH, HALF_WIDTH } from '../shared/track.js'

const { sin, cos, max, min } = Math
const iron = 0x283438,
  ivory = 0xffedd7,
  orange = 0xd34f26,
  brass = 0xedb457
const both = [-1, 1]

// Near-horizontal evening light through narrow gaps in the redwoods.
// Every streak runs parallel to the sunset, including around the bend.
// Overlapping soft edges separate the tree trunks without a full fog pass.
function* forestLight(b, track, ground, group, light, software, castFerns) {
  yield* ground.castRock(light)
  yield* ground.castFirs(light)
  yield* castFerns(light)
  delete ground.castRock
  delete ground.castFirs
  const gap = yield* sunflecks(group, light, software)
  const bed = group.getObjectByName('Spire · redwood duff').geometry.attributes
  // Duff and earth banks share the same colour buffer.
  for (let i = 0; i < bed.position.count; i += 8000) {
    light.tint(bed.position.array.subarray(i * 3), bed.color.array.subarray(i * 3),
      min(8000, bed.position.count - i), 0.47)
    yield
  }
  const random = randomSource(5265)
  const [sx, sy, sz] = SPIRE_SUN
  const length = Math.hypot(sx, sz)
  const x = sx / length,
    y = sy / length,
    z = sz / length
  for (const [s, height, width, count] of [
    [466, 7.4, 1.51, 3],
    [478, 6.58, 1.91, 5],
    [494, 5.9, 1.84, 3],
    [506, 6.92, 2.15, 4]
  ]) {
    for (let i = 0; i < count; i++) {
      const station = s + 5.42 * (random() - 0.5)
      // Spread fine strands through different parts of the gap so they
      // do not merge into one bright stripe when viewed from the bend.
      const halo = i === 0
      const jitter = random() - 0.5
      const level = halo ? jitter : (i - count * 0.5 + 0.74 * jitter) / (count - 1)
      const h = height + level * width * 2.1
      // Keep the broad halo above the chase lens. Even a transparent
      // edge can cover a whole frame when the camera crosses its plane.
      const size = min(h - 3.56, halo ? 2.1 * width : 0.23 + width * random() * 0.62)
      const glow = halo ? 0.53 : 0.39 + 0.28 * random()
      const start = 10 + 7 * random(),
        end = (halo ? 6 : 0) + 13 * random()
      if (size <= 0) continue
      // Each shaft must clear the wood at its down-sun end. Search along
      // the road for a gap in the sprays without changing the sun angle.
      let p
      for (let k = 0; k <= 24; k++) {
        const candidate = track.sample(station + (k % 2 ? k + 1 : -k) * 0.19)
        const px = candidate.x - end * x,
          py = candidate.y + h - end * y,
          pz = candidate.z - end * z
        if (light.cover(px, py, pz) || gap(px, py, pz) < 0.55) continue
        p = candidate
        break
      }
      if (!p) continue
      // Lean each opening across the sun axis to catch different edges
      // of the overhanging boughs. Every strand stays parallel.
      const tilt = 0.57 * sin(station + h)
      // The road rises as the light falls across it. End each strand
      // above the far lane, including the lower edge of a tilted gap.
      const slope = Math.tan(p.pitch)
      const gradeX = slope * sin(p.heading),
        gradeZ = -slope * cos(p.heading)
      const fall = y - gradeX * x - gradeZ * z
      const spill = halo ? 0.57 : 0.08
      const rows = []
      for (let j = 0; j <= 8; j++) {
        const v = j / 4 - 1
        const rise = p.y + h + v * size
        const offset = v * size * tilt
        const ax = p.x - z * offset,
          az = p.z + x * offset
        const clearance = rise - p.y - (ax - p.x) * gradeX - (az - p.z) * gradeZ
        const reach = fall > 0 ? min(end, max(0, clearance - 3.28) / fall) : end
        const opening = gap(ax - reach * x, rise - reach * y, az - reach * z)
        const flux = glow * (1 - v * v) ** 2 * (spill + (1 - spill) * opening)
        rows.push([0, 0.16, 0.35, 0.59, 0.79, 1].map(u => {
          const d = start - u * (start + reach)
          const px = ax + d * x,
            py = rise + d * y,
            pz = az + d * z
          // Thicker pockets of mist linger between the trees.
          const mist = max(
            0.06,
            0.7 + 0.58 * sin(px * 0.43 + py * 0.83) + 0.39 * cos(pz * 0.46 - px * 0.3)
          )
          const lightHere = 1 - light.cover(px, py, pz)
          return [px, py, pz, u, v, min(1, sin(u * Math.PI) * (1.4 - u) * flux * mist * lightHere)]
        }))
      }
      b.sheet(rows, halo ? 0xffe7cb : 0xffcf95, 'shafts', 162)
    }
  }
}

// Bend the two branch profiles into low sprays. Their rising stems and
// drooping tips pick up more of the late light than the shaded bases.
function undergrowth(b, ground, p, random, software) {
  const y = ground(p.x, p.z)
  if (Math.abs(y - p.y) > 2.5) return
  const size = 0.78 + 1.2 * random()
  const spin = random() * tau
  const tint = random() < 0.33 ? 0xfedc75 : 0xd5fb89
  const count = software ? 5 : 8
  for (let i = 0; i < count; i++) {
    const f = frame([p.x, y - 0.18, p.z], spin + i * 2.4)
    const width = size * (0.53 + random() * 0.64)
    const tilt = 0.42 + random() * 0.56
    const v = (i % 2) * 0.5
    const rows = [0, 0.45, 1].map(t => {
      const rise = size * t * (2.1 - t * 1.56) * tilt
      return both.map(side => [
        ...f(width * t, rise + side * size * 0.27, side * size * 0.43),
        0.751 + 0.248 * t,
        v + 0.25 + 0.247 * side,
        0.13 + 1.37 * t
      ])
    })
    b.sheet(rows, tint, 'leaf')
  }
}

function timberline(b, ground, tree, rng, software) {
  const { x, z, y } = tree
  const foot = ground(x, z) - 3
  ground.shadeRoots(x, z, 25)
  const h = max(37, y - foot + 19) + rng() * 24
  const r = 0.82 + rng() * 1.03
  const bend = rng() * 2 - 1
  const rows = []
  // Keep three rings against the ground, where the grain leaves the
  // buttresses. Above eye level a single taper reaches the live crown.
  const n = software ? 10 : 16
  for (const [rise, width, ao] of [
    [0, 1.45, 0.065],
    [2.94 / h, 1.28, 0.26],
    [4.61 / h, 1.12, 0.49],
    [0.54, 0.73, 0.96],
    [0.97, 0.07, 0.4]
  ]) {
    const row = []
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n
      // Continue the seven ridges of the lateral roots up the bole.
      // The frame around a root measures azimuth from X, the trunk from Z.
      const groove = cos(7 * (tau * 0.25 - a - x + 0.1 * z))
      const flare = max(0, 1 - rise / 0.21) * groove
      const radius = r * width * (1 + 0.14 * flare + 0.082 * sin(a * 5 + z) + 0.033 * cos(3 * a + rise))
      // Each buttress meets the actual cliff face on its downhill side.
      const px = x + sin(a) * radius + bend * rise
      const pz = z + cos(a) * radius
      const py = rise === 0 ? min(foot, ground(px, pz) - 1.8) : foot + rise * h
      const tone = 0.84 + 0.18 * sin(5 * a + z) + 0.12 * cos(7 * a + x) + 0.29 * flare
      const u = (i * Math.round(2.5 * r)) / n + x * 0.3
      const moss = py < foot + 5 && sin(a * 5 + z) + 0.8 * groove < -0.21
      row.push([px, py, pz, u, (py - foot) / 4.3 + sin(z), ao * tone, moss ? 0x90ad6e : 0xc8d3da])
    }
    rows.push(row)
  }
  b.sheet(rows, 0xc8d3da, 'bark')
  buttresses(b, ground, x, z, r, software)
  // A redwood carries long lateral boughs, with sparse broken limbs
  // below the live crown. Each elevation occupies the last column of
  // the shared forest atlas. Its branch starts at the left midpoint.
  function fan(f, width, depth, tile, light, tilt, colour) {
    const tip = width * tilt
    const v = 0.5 * tile
    for (const [dy, dz] of [[depth, depth * 0.28], [-depth * 0.42, depth * 0.93]]) {
      b.face(
        [f(0, -dy, -dz), f(width, tip - dy, -dz), f(width, tip + dy, dz), f(0, dy, dz)],
        colour,
        'leaf',
        [0.751, v + 0.003, 0.999, v + 0.497],
        light * 0.49,
        light
      )
    }
  }
  // Drift groundcover into the hollows between flutes. A few evergreen
  // saplings grow through the mat on the gentler contours.
  const colony = randomSource(17 + Math.floor(Math.abs(z * 1673 + x * 577)))
  for (let j = 0; j < (software ? 3 : 5); j++) {
    const a = x + 2.4 * j
    const w = 1.98 + 0.62 * sin(z + j * 4.1)
    const reach = r + 1.03 + 1.46 * colony()
    const px = x + cos(a) * reach
    const pz = z + sin(a) * reach
    const py = ground(px, pz)
    if (py < 1 || py > foot + 4.7 || py < foot - 0.75) continue
    const dx = ground(px + 1, pz) - ground(px - 1, pz)
    const dz = ground(px, pz + 1) - ground(px, pz - 1)
    if (Math.hypot(dx, dz) > 1.61) continue
    const yaw = Math.atan2(-dx, dz)
    if (colony() < 0.77) {
      const size = 0.98 + 1.15 * colony()
      groundcover(b, ground, px, pz, yaw, size, colony() < 0.54 ? 0 : 2, colony, software)
      if (!software) groundcover(b, ground, px, pz, yaw + 0.84, size * 0.87, 1, colony, true)
      continue
    }
    const h = 1.46 + 0.78 * cos(a * 4)
    const u = (j % 3) * 0.25
    for (const angle of [yaw - 0.42, yaw + 0.53]) {
      const f = frame([px, py - 0.83, pz], angle)
      b.face(
        [f(-w, 0), f(w, 0), f(w, h + 1), f(-w, h + 1)],
        0xc2d3b3,
        'leaf',
        [u + 0.002, 0, u + 0.248, 1],
        0.07,
        1.12
      )
    }
  }
  // The narrow leader extends above the upper limbs. Its base overlaps
  // the tapered shaft so the tree never ends in a blunt pole.
  const leader = frame([x + bend * 0.94, foot + h * 0.69, z], x)
  const u = (Math.floor(Math.abs(z)) % 3) * 0.25
  const spread = h * (0.153 + 0.043 * sin(z))
  const wind = 0.19 * spread * cos(3 * z)
  for (const a of [0, 1.43]) {
    const dx = spread * cos(a),
      dz = spread * sin(a)
    b.face(
      [
        leader(-dx, 0, -dz),
        leader(dx, 0, dz),
        leader(dx + wind, h * 0.37, dz),
        leader(-dx + wind, h * 0.37, -dz)
      ],
      0xdcf2c7,
      'leaf',
      [u + 0.002, 0, u + 0.248, 1],
      0.27,
      1.09
    )
  }
  const count = 15
  const bare = 0.39 + 0.21 * sin(x * 2.32 + z)
  for (let j = 0; j < count; j++) {
    const a = j * 2.39996 + x + 0.62 * sin(z + 1.79 * j)
    const t = j / count
    const rise = bare + (0.88 - bare) * t + 0.044 * sin(x + j * 3.28)
    const length = 5.8 + rng() * 6.3
    const tile = Math.floor(rng() * 2)
    if (software && j % 3 === 1) continue
    const f = frame([x + bend * rise, foot + h * rise, z], a)
    const width = length * min(0.84, 0.34 + t * 2.6, 2.69 - 2.33 * t)
    const tilt = 0.32 * t - 0.25 + 0.24 * sin(z + j)
    const light = 0.63 + 0.54 * t - 0.29 * cos(a - 0.42)
    const colour = sin(a * 2.4) > 0 ? 0xbccdbf : 0xe6e3ac
    const depth = width * (0.31 + 0.13 * t + 0.09 * sin(4 * a))
    fan(f, width, depth, tile, light, tilt, colour)
    // Where a branch reaches the rock, shadow the pocket beneath it.
    // Skip limbs with a clear gap to avoid painting the ravine floor.
    const tip = f(width * 0.83, width * 0.83 * tilt)
    const clearance = tip[1] - ground(tip[0], tip[2])
    if (clearance > -3 && clearance < 4) ground.shadeRoots(tip[0], tip[2], 12)
    // Side shoots emerge from the first third of a live limb, carrying
    // the needles around its sides instead of making one solid crescent.
    if (j % 3 !== 1) {
      const q = 0.3
      const shoot = frame(f(width * q, width * q * tilt), a + (j % 2 ? 0.72 : -0.91))
      const length = width * (0.57 + 0.19 * sin(a))
      fan(shoot, length, depth * 0.65, 1 - tile, light * 0.82, tilt * 0.42 + 0.18 * cos(x), colour)
    }
    if (j < 7) {
      // Leave irregular stubs where shaded limbs have broken off.
      const d = r + 0.42 + sin(x + j) * 0.36
      const py = -h * (0.045 + 0.06 * (1 + cos(j + x)))
      b.beam(f(0, py, 0), f(d, py + 0.66 * sin(j * x), 0.46), 0.16, 0.045, 0xbec5bc, 5, 'bark', 135)
    }
  }
}

function hut(b, f, yaw, w, d, h, colour) {
  const box = (x, y, z, width, height, depth, col, mat) =>
    b.box(f(x, y, z), width, height, depth, col, yaw, mat)
  box(0, h / 2 - 2, 0, w, h + 4, d, colour, 'walls')
  box(0, 0.3, 0, w + 0.3, 0.6, d + 0.3, 0x77604c)
  const ridge = h + d * 0.24
  for (const s of both) {
    const z = d * 0.5 * s
    const q = w * 0.5 + 0.45
    b.face(
      [f(-q, h - 0.2, z + s * 0.46), f(q, h - 0.2, z + s * 0.46), f(q, ridge, 0), f(-q, ridge, 0)],
      orange,
      'roof'
    )
    b.face([f(w * 0.5 * s, h, z), f(w * 0.5 * s, h, -z), f(w * 0.5 * s, ridge, 0)], colour, 'walls')
    box(0, h - 0.25, z + s * 0.45, w + 0.96, 0.21, 0.15, iron)
    for (let x = -q; x <= q; x += 0.79)
      b.beam(f(x, h - 0.2, z + s * 0.46), f(x, ridge, 0), 0.052, 0.052, 0x6b372b, 4, 'trim', 150)
    const bays = Math.floor(w / 2.65)
    for (let i = 0; i < bays; i++) {
      const x = w * ((i + 0.5) / bays - 0.5)
      box(x, h * 0.52, z, 1.39, 2.15, 0.22, ivory)
      box(x, h * 0.52, z + 0.13 * s, 1.16, 1.92, 0.075, 0x477282, 'glass')
      box(x, h * 0.52, z + 0.18 * s, 0.058, 2, 0.07, ivory)
      box(x, h * 0.52, z + 0.18 * s, 1.23, 0.076, 0.07, ivory)
      box(x, h * 0.52 - 1.12, z + 0.19 * s, 1.55, 0.18, 0.48, iron)
    }
  }
  for (const side of both) {
    const x = (w / 2) * side
    for (const s of both) {
      b.beam(
        f(x + 0.4 * side, h - 0.2, (d / 2 + 0.45) * s),
        f(x + 0.4 * side, ridge, 0),
        0.112,
        0.112,
        ivory,
        5
      )
      box(x, h * 0.5, d * 0.49 * s, 0.3, h, 0.31, 0x714235)
    }
    box(x, h - 0.21, 0, 0.41, 0.25, d + 0.85, 0x704c37)
    box(x, h + 0.19, 0, 0.33, 0.76, d * 0.15, iron)
    for (let i = -2; i <= 2; i++) box(x + 0.15 * side, h + 0.13 * i + 0.21, 0, 0.128, 0.045, d * 0.154, ivory)
    if (w > 12) {
      box(x, 2.9, 0, 0.32, 5.8, 4.3, 0x523c36)
      box(x + side * 0.23, 5.97, 0, 0.8, 0.29, 4.84, 0x413d35)
      for (let j = -4; j <= 4; j++) box(x + side * 0.17, 2.88, j * 0.49, 0.1, 5.68, 0.12, 0x6d533c)
      for (const s of both)
        b.beam(f(x + side * 0.21, 5.61, 1.99 * s), f(x + side * 0.21, 0.25, 0), 0.131, 0.131, 0x997350, 5)
    }
  }
  box(0, ridge, 0, w + 1, 0.23, 0.29, iron)
  box(w * 0.31, ridge - 0.2, 0.68, 0.92, 3, 0.9, 0xb57952)
  box(w * 0.31, ridge + 1.23, 0.68, 1.15, 0.31, 1.11, iron)
}

function lightStation(b, track, ground) {
  const p = track.sample(3240, 35)
  const yaw = p.heading - Math.PI / 2
  const f = frame([p.x, ground(p.x, p.z) + 0.38, p.z], yaw)
  const polar = (a, y, r) => f(r * sin(a), y, r * cos(a))
  const ring = (y, r, col, rise = 0.12, top = r, kind = 'trim') => {
    const rows = [
      [y, r, 0.61],
      [y + rise, top, 1]
    ].map(([level, radius, ao]) =>
      Array.from({ length: 33 }, (_, i) => [
        ...polar((tau * i) / 32, level, radius),
        i * 0.32,
        level * 0.21,
        ao
      ])
    )
    b.sheet(rows, col, kind)
  }
  // Lamp service room, keeper quarters and retaining wall.
  hut(b, (x, y, z) => f(x + 9, y, z), yaw, 10, 6, 4, ivory)
  hut(b, (x, y, z) => f(x - 8, y, z + 5), yaw, 8, 5, 3.45, 0xe5c8a3)
  ring(-8, 17, 0xb2afa5, 8, 15, 'walls')
  ring(0, 15, 0xa5a589, 0.1, 0, 'walls')
  ring(-1, 4.6, 0x5b5649, 2.42, 4.6)
  // Whitewash over irregular courses. Dirt and rust collect under
  // the gallery brackets and at the foot of the tapered shaft.
  const shaft = y => 4.35 - ((y - 1.42) * 1.91) / 16.8
  const limewash = [1.42, 1.95, 2.75, 5, 8.5, 12, 15.1, 16.5, 17.3, 18.22].map(y =>
    Array.from({ length: 49 }, (_, i) => {
      const a = (tau * i) / 48
      const damp = max(0, 1 - (y - 1.42) / 1.6)
      const stain = max(0, 1 - (18.22 - y) / (2.1 + sin(7 * a)))
      const light = 1 - 0.54 * damp - stain * (0.47 + 0.28 * cos(12 * a))
      return [...polar(a, y, shaft(y)), i / 8, y / 4, light]
    })
  )
  b.sheet(limewash, 0xf4f4ef, 'masonry')
  ring(1.42, 4.67, ivory, 0.38, 4.28)
  for (let i = 0; i < 4; i++) {
    const y = i * 4.1 + 3.4,
      a = 0.22 + i * 1.93
    const radius = shaft(y)
    const angle = yaw - a
    b.box(polar(a, y, radius), 1.13, 2.28, 0.43, 0x8d7970, angle)
    b.box(polar(a, y, radius + 0.22), 0.88, 1.93, 0.1, 0x355464, angle, 'glass')
    b.box(polar(a, y - 1.22, radius + 0.15), 1.37, 0.19, 0.59, ivory, angle)
    b.box(polar(a, y, radius + 0.29), 0.92, 0.09, 0.12, ivory, angle)
  }
  ring(17.95, 2.6, iron, 1.5, 3.98)
  ring(19.43, 4.06, iron, 0.35)
  ring(19.76, 4, iron, 0.1, 0)
  ring(19.77, 2.45, iron, 2.72)
  ring(22.48, 2.8, 0x62574b, 0.32)
  ring(22.8, 2.8, iron, 0.04, 0)
  // Brass and glass steps around the central refracting bull's-eye.
  ring(22.85, 1.69, 0x966134, 2.6, 1.69, 'lamp')
  for (let i = -3; i <= 3; i++) {
    const y = 24.15 + 0.355 * i
    const r = 1.99 - 0.077 * Math.abs(i)
    ring(y - 0.161, 1.69, 0xffd486, 0.24, r, 'lamp')
    ring(y + 0.079, r, 0xf8ae55, 0.083, 1.69, 'lamp')
  }
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      next = a + tau / 24
    const wire = (y, r) => b.beam(polar(a, y, r), polar(next, y, r), 0.057, 0.057, iron, 5)
    for (const y of [20.32, 21.02]) wire(y, 3.83)
    b.beam(polar(a, 19.63, 3.83), polar(a, 21.02, 3.83), 0.058, 0.058, iron, 5)
    if (i % 2) continue
    b.beam(polar(a, 22.68, 2.3), polar(a, 25.74, 2.3), 0.095, 0.095, iron)
    b.beam(polar(a, 17.81, 2.44), polar(a, 19.5, 3.91), 0.15, 0.15, iron)
    b.beam(polar(a, 25.79, 2.72), f(0, 27.62), 0.052, 0.052, 0xfb955d)
  }
  ring(24.24, 2.34, iron)
  ring(25.52, 2.77, iron, 0.29)
  ring(25.79, 2.79, orange, 1.86, 0.19)
  ring(27.64, 0.37, brass, 0.6, 0.25)
  ring(28.2, 0.1, iron, 1.65, 0.02)
  return new T.Vector3().fromArray(f(0, 24.15))
}

function* mine(b, track, ground) {
  const p = track.sample(3775, 30)
  const yaw = p.heading - Math.PI / 2
  const f = frame([p.x, p.y + 1, p.z], yaw)
  const brace = (a, c, width, col = 0xbb5a39) => b.beam(f(...a), f(...c), width, width, col, 5)
  function footing(x, y, z, r) {
    const pt = f(x, 0, z)
    const bottom = min(y - 0.5, ground(pt[0], pt[2]) - p.y - 3)
    b.box(f(x, (y + bottom) / 2, z), r, y - bottom + 0.41, r, 0x987453, yaw, 'walls')
  }
  for (const s of both) {
    for (const t of both) {
      const base = f(s * 6, 0, t * 5)
      const foot = min(-0.4, ground(base[0], base[2]) - 3 - p.y - 1)
      b.box(f(s * 6, foot / 2, t * 5), 2.11, -foot + 1, 2.22, 0xa39b8b, yaw, 'walls')
      brace([s * 6, 0, t * 5], [s * 3, 26, t * 2.4], 0.49)
      for (let j = 0; j < 5; j++) {
        const a = 6 - 0.6 * j,
          z = 5 - 0.52 * j,
          h = j * 5.2
        brace([s * a, h, t * z], [-s * (a - 0.6), h + 5.2, t * (z - 0.52)], 0.168)
        brace([s * a, h, t * z], [s * (a - 0.6), h + 5.2, -t * (z - 0.52)], 0.168)
        if (s === 1 && t === 1) b.box(f(0, h, 0), a * 2 + 0.8, 0.36, z * 2 + 0.9, iron, yaw)
      }
    }
    footing(-19, -7, 6 * s, 2)
    brace([-3, 25, 2.4 * s], [-19, -7, 6 * s], 0.55)
    brace([3, 26, s * 2.4], [3, 31, s * 2.4], 0.33)
    brace([-3, 26, s * 2.4], [-3, 31, s * 2.4], 0.33)
    brace([-3.4, 30.8, s * 2.4], [3.4, 30.8, s * 2.4], 0.41)
  }
  yield
  function pulley(x, y, z, r) {
    const point = (a, d) => [x + cos(a) * r, y + sin(a) * r, z + d]
    for (let i = 0; i < 36; i++) {
      const a = (tau * i) / 36
      for (const s of both) brace(point(a, s * 0.28), point(a + tau / 36, s * 0.28), 0.215, 0x823e26)
      if (i % 2 === 0) brace([x, y, z], point(a, 0), 0.138, 0xb87142)
      if (i % 2) brace(point(a, -0.34), point(a, 0.34), 0.15, iron)
    }
    brace([x, y, z - 1], [x, y, z + 1], r * 0.125, iron)
  }
  pulley(0, 29, 0, 3.96)
  brace([0, 29, -3.61], [0, 29, 3.61], 0.33, brass)
  brace([-2.2, 32.23, 0], [-42, 4, 0], 0.117, iron)
  brace([3.96, 29, 0], [3.96, 1, 0], 0.108, iron)
  yield
  // Broken-down tailings wheel on the approach, grounded in the ravine.
  const mill = f(-28, 0, -6)
  const h = max(-4, ground(mill[0], mill[2]) - p.y - 1)
  pulley(-28, h + 8.7, -6, 8.32)
  for (const s of both)
    for (const t of both) {
      footing(-28 + t * 4, h - 2, -6 + s, 1.8)
      brace([-28, h + 8.7, -6 + s], [-28 + t * 4, h - 2, -6 + s], 0.49, 0x624b38)
    }
  brace([-28, h + 8.7, -7.8], [-28, h + 8.7, -4.2], 0.36, brass)
  hut(b, (x, y, z) => f(x - 44, y, z), yaw, 17, 10, 7, 0xd5a06a)
  hut(b, (x, y, z) => f(x + 20, y, z), yaw, 21, 10, 9, 0xdfb699)
  for (const [x, w] of [
    [-44, 17],
    [20, 21]
  ])
    b.box(f(x, -25, 0), w - 0.15, 49.96, 9.85, 0x987452, yaw, 'walls')
  for (let x = 9; x <= 34; x += 5) {
    for (const s of both) {
      footing(x, -6, s * 2, 1.27)
      brace([x, -6, s * 2], [x, 21 - x * 0.49, s * 2], 0.28)
    }
    brace([x, 21 - x * 0.49, -2], [x, 21 - x * 0.49, 2], 0.33)
  }
  for (const s of both) brace([1, 20.51, s * 2], [34, 4.34, s * 2], 0.7)
}

export function* addLandmarkSteps(group, track, software) {
  const ground = group.userData.spireGround
  const loader = courseTextures(group)
  const map = (path, colour = true) => {
    const tex = loader.load('/' + path + '.webp')
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    if (colour) tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  const common = { vertexColors: true, side: T.DoubleSide }
  const stone = group.getObjectByName('Spire · concrete piers')?.material.map || map('vale/limestone')
  const b = batches(
    group,
    {
      trim: new T.MeshStandardMaterial({ ...common, roughness: 0.62, metalness: 0.23 }),
      walls: new T.MeshStandardMaterial({ ...common, map: stone, roughness: 0.89 }),
      masonry: new T.MeshStandardMaterial({
        ...common,
        map: stone,
        roughness: 0.82,
        color: new T.Color(1.68, 1.85, 2.06)
      }),
      roof: new T.MeshStandardMaterial({ ...common, map: map('caldera/siding'), roughness: 0.73 }),
      glass: new T.MeshStandardMaterial({ ...common, roughness: 0.24, metalness: 0.59 }),
      lamp: new T.MeshBasicMaterial({ ...common, color: new T.Color(3, 2.3, 1.8) }),
      shafts: new T.MeshBasicMaterial({
        ...common,
        transparent: true,
        depthWrite: false,
        fog: false,
        forceSinglePass: true,
        opacity: 0.145,
        blending: T.AdditiveBlending
      }),
      fern: new T.MeshStandardMaterial({
        ...common,
        map: map('spire/fern'),
        color: new T.Color(3.48, 4.25, 3.73),
        emissive: new T.Color(0x061105),
        alphaTest: 0.34,
        roughness: 0.87
      }),
      bark: new T.MeshStandardMaterial({
        ...common,
        map: map('spire/redwood'),
        normalMap: software ? null : map('spire/redwood-n', false),
        roughness: 0.94
      }),
      leaf: leafEdges(
        new T.MeshBasicMaterial({
          ...common,
          map: group.getObjectByName('Spire · subalpine firs')?.material.map || map('spire/firs'),
          alphaTest: 0.28
        }),
        false
      ),
      surf: { map: { offset: {} } },
      shade: new T.MeshBasicMaterial({
        ...common,
        map: map('lido/canopy', false),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        forceSinglePass: true,
        color: 0x292329
      })
    },
    SPIRE_SUN
  )
  const optic = lightStation(b, track, ground)
  group.userData.beacon = stationBeacon(group, track, b.materials.lamp, optic)
  yield
  yield* mine(b, track, ground)
  const rng = randomSource(92413)
  const soil = group.userData.spireSoil || ground
  for (const [lo, hi] of [
    [268, 510],
    [545, 840],
    [2740, 3060]
  ]) {
    for (let s = lo; s < hi; s += 6 + rng() * 9) {
      for (const side of both) {
        if ((side > 0 && s > 2450) || rng() < 0.17) continue
        const cut = track.branch(s)
        const route = cut?.side === side ? cut.route : 0
        const near = s < 900
        const x = (route ? CUT_WIDTH : HALF_WIDTH) + (near ? 4.8 + rng() * 5.7 : 6 + rng() * 10)
        const p = track.sample(s, side * x, route)
        if (soil(p.x, p.z) < 1.2 || soil(p.x, p.z) > p.y + 10) continue
        timberline(b, soil, p, rng, software)
      }
      yield
    }
  }
  // Staggered thickets along the outside of the road, beneath the
  // trunks. Orient each spray along the contour and seat its roots
  // on the downhill side. These use the same atlas and spatial cells.
  const seed = randomSource(63516)
  const fern = randomSource(91608)
  for (let s = 519; s < 812; s += 1.7 + 3.9 * seed()) {
    for (let i = 0; i < 4; i++) {
      const base = track.sample(s + fern() * 4, -18.7 - 5.7 * fern())
      undergrowth(b, soil, base, fern, software)
    }
    yield
    const x = -(track.edge(s, -1) + 5.5 + seed() * 7)
    const p = track.sample(s, x)
    const y = soil(p.x, p.z)
    if (y > p.y + 3 || y < p.y - 5) continue
    const w = 1.48 + 2.47 * seed()
    const h = 2.51 + 4.1 * seed()
    const u = Math.floor(seed() * 3) * 0.25
    const f = frame([p.x, y - 1.26, p.z], p.heading - 1.54 + 0.37 * sin(s))
    const lean = seed() - 0.5
    b.face(
      [f(-w, 0), f(w, 0), f(w + lean, h), f(-w + lean, h)],
      0xb8d294,
      'leaf',
      [u + 0.002, 0, u + 0.248, 1],
      0.12,
      0.89
    )
    ground.shadeRoots(p.x, p.z, 7)
  }
  const castFerns = yield* understorey(b, track, soil, software)
  delete ground.shadeRoots
  delete soil.shadeRoots
  group.userData.spireSlide = yield* slideSteps(track, soil, software)
  delete group.userData.spireSoil
  const update = yield* b.finishSteps(track, light =>
    forestLight(b, track, ground, group, light, software, castFerns)
  )
  yield* frondLight(group, b.materials.fern)
  return update
}
