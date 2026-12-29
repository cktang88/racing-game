import * as T from 'three'
import { batches, frame, randomSource, tau, MID } from './lido-batch.js'
import { nursery } from './lido-plants.js'
import { courseTextures } from './textures.js'

const { sin, cos, PI } = Math
const timber = 0x502c21,
  oak = 0x93512f,
  iron = 0x332025,
  shadow = 0x201923,
  ivory = 0xffefca
const dye = [0xa4212e, 0x1f6c77, 0xe59825, 0x666a35, 0x354c70]

// Both ends of the circuit use the same stone charts as the fortified ridge.
// No copies of the charts are loaded for repeated street frontages.
export function villageBatch(group, software) {
  const loader = courseTextures(group)
  const map = (name, color = true) => {
    const t = loader.load('/lido/' + name + '.webp')
    if (color) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  const common = { vertexColors: true, side: T.DoubleSide }
  const tint = file => new T.MeshLambertMaterial({ ...common, map: file ? map(file) : null })
  function stone(name, relief) {
    if (software) return tint(name)
    return new T.MeshStandardMaterial({
      ...common,
      map: map(name),
      normalMap: map(relief, false),
      normalScale: new T.Vector2(0.68, 0.68),
      roughness: 0.93
    })
  }
  const leaves = group.getObjectByName('Bellfort · oak groves')?.material.map || map('groves')
  return batches(group, {
    leaf: new T.MeshBasicMaterial({ ...common, map: leaves, alphaTest: 0.44 }),
    ashlar: stone('ashlar', 'ashlar-normal'),
    masonry: stone('wall', 'brick'),
    roof: tint('roof'),
    bark: tint('bark'),
    canvas: tint(),
    trim: tint(),
    surf: { map: { offset: {} } },
    shade: new T.MeshBasicMaterial({
      ...common,
      map: map('canopy', false),
      color: 0x291d23,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      forceSinglePass: true,
      transparent: true
    })
  })
}

// Local +Z faces the road. Pointed shop openings and paired lights are
// inset into the stone and bounded by a raised archivolt and string course.
function opening(b, f, x, y, z, r, h, ground, lit) {
  const ring = []
  const curve = (t, rad) => f(x + rad * t, y + h + rad * (1 - t * t) * (1.22 - Math.abs(t) * 0.32), z)
  for (let i = 0; i <= 10; i++) {
    const t = 1 - i / 5
    ring.push(curve(t, r))
    if (i)
      b.face(
        [ring[i - 1], ring[i], curve(t, r + 0.13), curve(t + 0.2, r + 0.13)],
        i % 2 ? ivory : 0xe3b992,
        'trim',
        null,
        0.84
      )
  }
  b.face([f(x - r, y, z), f(x + r, y, z), ...ring], lit ? 0xe99947 : shadow, 'trim', null, 0.36)
  for (const d of [-1, 1]) {
    const u = x + d * (r + 0.065)
    b.face(
      [f(u - 0.065, y, z), f(u + 0.065, y, z), f(u + 0.065, y + h, z), f(u - 0.065, y + h, z)],
      ivory,
      'trim',
      null,
      0.55
    )
  }
  if (ground) {
    b.face(
      [
        f(x - r, y, z + 0.02),
        f(x + r, y, z + 0.02),
        f(x + r, y + h * 0.94, z + 0.02),
        f(x - r, y + h * 0.94, z + 0.02)
      ],
      oak,
      'bark',
      [0, 0, 0.8, 1],
      0.4
    )
    for (const dx of [-0.5, 0.5]) {
      for (const dy of [0.3, 0.78])
        b.beam(
          f(x + dx * r * 0.4, y + h * dy, z + 0.05),
          f(x + dx * r * 1.92, y + h * dy, z + 0.05),
          0.048,
          0.068,
          iron,
          4,
          'trim',
          MID
        )
    }
  }
  b.beam(
    f(x, y, z + 0.045),
    f(x, y + h + r * 1.2, z + 0.045),
    ground ? 0.04 : 0.058,
    0.047,
    ground ? timber : ivory,
    5,
    'trim',
    MID
  )
  if (!ground)
    b.beam(f(x - r, y + h, z + 0.045), f(x + r, y + h, z + 0.045), 0.045, 0.045, ivory, 4, 'trim', MID)
}

function market(b, f, yaw, x, z, color) {
  // The market floor bridges the step between the deck and the lower
  // strip fields. Sink the stone foot well below the steepest grade.
  b.box(f(x, -3.39, z + 1.1), 4.36, 5.38, 2.38, 0xe4c79f, yaw, 'ashlar')
  const span = 4,
    width = span / 8
  for (const side of [-1, 1]) {
    b.box(f(x + 1.95 * side, 0.7, z + 1.94), 0.115, 3.85, 0.115, timber, yaw)
    b.beam(f(x + 1.95 * side, 2.53, z + 1.94), f(x + 1.95 * side, 3.2, z), 0.065, 0.065, timber)
  }
  for (let i = 0; i < 8; i++) {
    const a = x - 2 + i * width,
      c = a + width,
      stripe = i % 2 ? color : ivory
    const row = (y, d) => [f(a, y, z + d), f(c, y, z + d)]
    const front = row(2.58, 2.1)
    b.face([...front, ...row(3.2, 0).reverse()], stripe, 'canvas')
    b.face(
      [front[0], f(a, 2.36, z + 2.1), f((a + c) / 2, 2.24, z + 2.1), f(c, 2.36, z + 2.1), front[1]],
      stripe,
      'canvas',
      null,
      0.65
    )
  }
  b.box(f(x, 0.04, z + 1.46), 3.8, 1.92, 0.8, timber, yaw, 'bark')
  b.box(f(x, 1, z + 1.46), 4.1, 0.13, 1, oak, yaw)
  for (let i = 0; i < 12; i++) {
    const u = x - 1.74 + i * 0.31
    b.beam(
      f(u, 1.06, z + 1.45),
      f(u, 1.31 + 0.13 * sin(i * 7), z + 1.45),
      0.22,
      0.035,
      [0xd0a75e, 0xaf3828, 0x825628][Math.floor(i / 4)],
      6,
      'trim',
      MID
    )
  }
}

function house(b, p, side, random, farm, shop) {
  const vary = randomSource(1103 + Math.abs(Math.floor(p.x * 151 + p.z * 811)))
  const yaw = p.heading + (side * PI) / 2 + (vary() - 0.5) * 0.14,
    f = frame([p.x, p.y, p.z], yaw)
  const w = farm ? 11 + vary() * 3.1 : 8.5 + 3 * random(),
    d = farm ? 9 : 7.5
  const floors = farm ? 0 : random() < 0.46 ? 2 : 1
  const h = 4.05 + floors * 3.25 + random() * 0.5 + (farm ? 0 : vary() * 1.3)
  const tint = [0xe5cda7, 0xcfac8e, 0xe1ad80, 0xf1d5ba][Math.floor(random() * 4)]
  const half = w / 2,
    front = d / 2
  const shade = dye[Math.floor(random() * dye.length)]
  const plaster = random() < 0.47 && !farm
  b.box(f(0, -1, 0), w, 10, d, tint, yaw, farm ? 'masonry' : 'ashlar', 0, 0.19)
  if (floors)
    b.box(
      f(0, (h + 4) / 2, 0),
      w + 0.27,
      h - 4,
      d + 0.54,
      plaster ? tint : 0xffebd2,
      yaw,
      plaster ? 'trim' : 'ashlar'
    )
  const top = h + (farm ? 2.9 : 1.66) + vary() * 1.13
  const tiles = [0xd6beaf, 0xe8dbac, 0xffd2b4, 0xb39788, 0xd99869][Math.floor(vary() * 5)]
  for (const s of [-1, 1]) {
    // Approaching racers see the end wall before they see the shop.
    const endYaw = yaw - (s * PI) / 2
    const end = frame(f(s * (half + 0.16), 0), endYaw)
    b.box(end(0, h + 0.58), 0.51, 0.88, 0.09, shadow, endYaw)
    for (const bay of [-1, 1]) {
      const u = bay * 1.96
      if (!farm) {
        b.box(end(u, 5.52), 1.12, 1.72, 0.11, shadow, endYaw)
        b.box(end(u, 4.62, 0.12), 1.46, 0.18, 0.27, ivory, endYaw)
        b.box(end(u + 0.84, 5.52, 0.09), 0.55, 1.74, 0.15, shade, endYaw, 'trim', MID)
      }
      b.box(end(u, 1.76), 0.42, 1.3, 0.12, shadow, endYaw)
    }
    const v = s * (front + 0.85),
      a = half + 0.57
    b.face(
      [f(-a, h - 0.24, v), f(a, h - 0.24, v), f(a, top, 0), f(-a, top, 0)],
      tiles,
      'roof',
      [0, 0, w / 3.8, 1.8],
      0.79
    )
    // Eave soffit and exposed rafter ends cast a deep line below the tile.
    b.face(
      [f(-a, h - 0.33, v), f(a, h - 0.33, v), f(a, h - 0.33, v - s * 0.91), f(-a, h - 0.33, v - s * 0.91)],
      timber,
      'bark',
      null,
      0.45,
      0.22
    )
    if (s > 0)
      for (let u = -half + 0.35; u < half; u += 1.23)
        b.beam(f(u, h - 0.45, front), f(u, h - 0.41, v), 0.095, 0.083, timber, 4, 'trim', MID)
    b.box(f(0, h - 0.31, v), w + 1.13, 0.17, 0.14, timber, yaw)
    b.face(
      [
        f(s * (half + 0.14), h - 0.35, -front - 0.5),
        f(s * (half + 0.14), h - 0.35, front + 0.5),
        f(s * (half + 0.14), top, 0)
      ],
      tint,
      'ashlar'
    )
  }
  b.beam(f(-half - 0.6, top, 0), f(half + 0.6, top, 0), 0.17, 0.17, 0xbd5731, 8)
  if (!farm) {
    const cx = half * (vary() < 0.5 ? -0.57 : 0.69)
    b.box(f(cx, top - 0.2, -1), 0.79, 3, 0.84, tint, yaw, 'ashlar')
    b.box(f(cx, top + 1.35, -1), 0.97, 0.21, 1.03, 0xa24c36, yaw)
  }
  const bays = farm ? 2 : 3
  for (let i = 0; i < bays; i++) {
    const x = w * ((i + 0.5) / bays - 0.5)
    opening(b, f, x, -0.7, front + 0.035, farm ? 1.42 : 1.12, 2.95, true, false)
    for (let j = 0; j < floors; j++) {
      const y = 4.55 + j * 3.25,
        z = front + 0.31
      if (plaster) {
        b.box(f(x - w / 6 + 0.06, y + 1, z), 0.16, 3.25, 0.15, timber, yaw)
        b.beam(f(x - w / 6 + 0.06, y - 0.45, z), f(x - 0.69, y + 0.95, z), 0.095, 0.095, timber, 4)
        b.box(f(x, y + 0.96, z), 1.35, 1.94, 0.08, shadow, yaw)
        const reveal = 0.7 + 0.19 * Math.sin(x * 4 + y + yaw * 5)
        for (const sign of [-1, 1]) {
          const u = x + sign * (0.68 + 0.29 * Math.cos(reveal))
          const angle = yaw - sign * reveal
          b.box(f(u, y + 0.94, z + 0.23), 0.58, 1.84, 0.12, shade, angle, 'trim', MID, 0.45)
          for (const dy of [0.33, 1.54])
            b.box(f(u, y + dy, z + 0.31), 0.59, 0.075, 0.045, iron, angle, 'trim', MID)
        }
        b.box(f(x, y - 0.05, z + 0.09), 1.71, 0.14, 0.33, ivory, yaw, 'trim', MID)
        b.box(f(x, y + 0.94, z + 0.07), 0.07, 1.89, 0.09, oak, yaw, 'trim', MID)
      } else {
        for (const sign of [-1, 1]) opening(b, f, x + sign * 0.51, y, z, 0.42, 1.38, false, random() < 0.12)
      }
    }
  }
  for (let j = 0; j < floors; j++)
    b.box(f(0, 4 + j * 3.25, 0), w + 0.44, 0.23, d + 0.77, plaster ? timber : ivory, yaw)
  if (shop) {
    market(b, f, yaw, -w * 0.15, front + 0.06, shade)
    const u = w * 0.36
    // Projecting trade colours are visible to drivers before the facade.
    b.beam(f(u, 4.35, front), f(u, 4.35, front + 2.12), 0.095, 0.08, timber)
    b.beam(f(u, 3.54, front), f(u, 4.35, front + 0.96), 0.06, 0.06, oak)
    const pennon = (a, y, z) => f(u + 0.07 * sin(z * 4) + a, y, front + z)
    b.face(
      [
        pennon(0, 4.32, 0.79),
        pennon(0, 4.32, 2.04),
        pennon(0, 2.91, 2.04),
        pennon(0, 2.24, 1.41),
        pennon(0, 2.91, 0.79)
      ],
      shade,
      'canvas'
    )
    for (const a of [-0.06, 0.06]) {
      b.face(
        [pennon(a, 4.09, 1.41), pennon(a, 3.54, 1.84), pennon(a, 2.94, 1.41), pennon(a, 3.54, 1.01)],
        ivory,
        'canvas'
      )
    }
  }
}

function mill(b, p) {
  const yaw = p.heading + PI * 0.24
  const f = frame([p.x, p.y, p.z], yaw)
  b.beam(f(0, -10), f(0, 13.8), 4.9, 4.22, 0xffe6c5, 36, 'ashlar')
  b.beam(f(0, 13.4), f(0, 14.1), 4.55, 4.55, timber, 36)
  b.beam(f(0, 14), f(0, 19.3), 4.92, 0.24, 0x946144, 36, 'bark')
  b.beam(f(0, 19.3), f(0, 20.4), 0.24, 0.04, iron)
  for (let i = 0; i < 12; i++) {
    const a = yaw + (tau * i) / 12,
      g = frame([p.x, p.y, p.z], a)
    b.box(g(0, 13.8, 4.31), 0.24, 0.66, 0.5, oak, a)
    if (i % 2 === 0) opening(b, g, 0, 7, 4.46, 0.42, 1.36, false, false)
  }
  opening(b, f, 0, -1.7, 4.7, 1.13, 4, true, false)
  b.beam(f(0, 13.8, 3.8), f(0, 13.8, 6.19), 0.44, 0.39, timber, 12)
  const origin = f(0, 13.8, 6.1)
  b.rig(
    'Lautrec sails',
    'canvas',
    m => {
      for (let i = 0; i < 4; i++) {
        const g = frame([0, 0, 0], (i * PI) / 2)
        const hub = (x, y, z = 0) => {
          const [u, w, v] = g(x, z, y)
          return [u, v, w]
        }
        m.beam(hub(0, 0), hub(0, 11), 0.19, 0.098, timber, 8)
        for (const d of [-1, 1]) m.beam(hub(1.16 * d, 2), hub(1.16 * d, 10.94), 0.06, 0.053, oak)
        for (let j = 0; j <= 15; j++) {
          const y = 2 + j * 0.59
          m.beam(hub(-1.2, y), hub(1.2, y), 0.052, 0.05, timber, 4)
        }
        m.face(
          [hub(0.02, 2.4, -0.17), hub(1.19, 2.4, -0.05), hub(1.19, 10.82, -0.05), hub(0.02, 10.82, -0.17)],
          ivory
        )
      }
      m.beam([0, 0, -0.6], [0, 0, 0.55], 0.68, 0.57, iron, 18)
    },
    (mesh, t) => {
      mesh.position.fromArray(origin)
      mesh.rotation.set(0, -yaw, t * 0.49, 'YXZ')
    },
    520
  )
}

// Shade the actual ground vertices under buildings and tree crowns. A
// falloff in the local grid follows steep grades without floating decals.
function contactPainter(group) {
  const earth = group.getObjectByName('Bellfort · strip fields')?.geometry
  if (!earth) return () => {}
  const { position, color } = earth.attributes
  const { widthSegments: nx, heightSegments: nz } = earth.parameters
  const step = position.getX(nx / 2 + 1) - position.getX(nx / 2)
  return (p, radius, opacity) => {
    const cx = nx / 2 + (p.x - position.getX(nx / 2)) / step,
      cz = nz / 2 + p.z / step
    const span = radius / step
    for (let row = Math.ceil(cz - span); row <= cz + span; row++) {
      for (let col = Math.ceil(cx - span); col <= cx + span; col++) {
        const i = row * (nx + 1) + col
        const d = ((position.getX(i) - p.x) ** 2 + (position.getZ(i) - p.z) ** 2) / (radius * radius)
        if (d >= 1) continue
        const k = 1 - opacity * (1 - d) ** 2
        color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
      }
    }
  }
}

function orchard(b, track, software, shade, houses) {
  const rng = randomSource(39060)
  const { bush, foliage, cypress } = nursery(b, track, 1422)
  // Small productive plots divided by narrow lanes and windbreaks.
  for (const [start, side, count] of [
    [271, -1, 5],
    [369, -1, 4],
    [675, 1, 8],
    [1701, 1, 6],
    [1919, -1, 11],
    [2100, -1, 8],
    [2310, 1, 7],
    [2412, -1, 6],
    [2490, -1, 9],
    [2600, 1, 12],
    [2741, -1, 10],
    [2990, 1, 4],
    [3100, -1, 8],
    [3351, -1, 4],
    [3539, -1, 6]
  ]) {
    const variety = rng() < 0.42 ? 2 : rng() < 0.5 ? 4 : 0
    for (let i = 0; i < count; i++) {
      const s = start + i * 6.1 + rng() * 2.7
      if (houses.some(h => h.side === side && Math.abs(s - h.s) < 10)) continue
      const offset = side * (16.6 + rng() * 5.6)
      const p = track.sample(s, offset)
      const f = frame([p.x, p.y, p.z], p.heading)
      const h = 4.9 + rng() * 3.9
      shade(p, h * 0.87, 0.74)
      if (i === 0 || (i === 1 && count > 6)) {
        cypress(f(0, -2.5), h * 1.78)
        continue
      }
      const lean = rng() - 0.5
      b.beam(f(0, -3.5), f(lean, h * 0.38), 0.36, 0.16, 0x82664b, 7, 'bark')
      for (const side of [-1, 1]) {
        const q = f(lean + side * h * 0.21, h * (0.18 + rng() * 0.1), rng() - 0.5)
        b.beam(f(lean * 0.71, h * 0.11), [q[0], q[1] + 1, q[2]], 0.15, 0.064, 0x684122, 5, 'bark', MID)
        foliage(q, h * 0.29, h * 0.52, variety, 2, 0.76)
      }
      foliage(f(lean, h * 0.31), h * 0.39, h * 0.61, variety, 3, 0.9)
      if (i % 3 === 0) bush(f(1, -2, 2), 1.7, 2.2, rng() < 0.82 ? 1 : 5)
    }
  }
  // Dense meadow at the fence foot, broken by the cart paths.
  for (const side of [-1, 1]) {
    for (let s = side < 0 ? 1700 : 2090; s < 3100; s += 1.36 + rng() * 1.15) {
      if (s % 155 < 32 || Math.abs(s - 2580) < 8) continue
      const p = track.sample(s, side * (12.87 + rng() * 1.64))
      const wheat = sin(s * 0.029 + side) > 0.12
      foliage(
        [p.x, p.y - 2.05, p.z],
        1.28 + rng() * 0.58,
        1.65 + rng() * 0.98,
        wheat ? 6 : 11,
        software ? 2 : 3,
        0.86,
        MID
      )
      if (rng() < 0.15) bush([p.x, p.y - 2.35, p.z], 1.42, 2.18 + rng() * 1.4, rng() < 0.77 ? 0 : 7)
    }
  }
}

function farmyard(b, track, random, shade) {
  mill(b, track.sample(2290, 26))
  shade(track.sample(2290, 26), 11, 0.88)
  // Small staggered sheaves follow the grade, leaving cart crossings open.
  for (const [start, side] of [
    [1850, -1],
    [2112, 1],
    [2250, -1],
    [2470, 1],
    [2600, -1],
    [2810, 1],
    [2890, -1]
  ]) {
    for (let i = 0; i < 10; i++) {
      for (const row of [0, 1]) {
        const p = track.sample(start + 5 * i + row * 2, side * (16 + row * 6 + 0.8 * cos(i)))
        const f = frame([p.x, p.y, p.z], p.heading)
        const h = 1.32 + 0.49 * sin(3.8 * i + start + row)
        b.beam(f(0, -4), f(0, h * 0.69), 1.67, 0.93, 0xffca61, 10, 'bark')
        b.beam(f(0, h * 0.69), f(0, h + 0.33), 1.04, 0.16, 0xffd16b, 10, 'bark')
        b.beam(f(0, h * 0.69 - 0.12), f(0, h * 0.69), 1.08, 1.08, oak, 10, 'trim', MID)
      }
    }
  }
  for (const [station, side] of [
    [1770, -1],
    [2060, -1],
    [2210, 1],
    [2390, -1],
    [2730, 1],
    [2940, -1],
    [3050, 1]
  ]) {
    const p = track.sample(station, side * 22)
    shade(p, 11, 0.88)
    house(b, p, side, random, true, false)
    const f = frame([p.x, p.y, p.z], p.heading)
    // Tied golden stooks, each a small cluster of unthreshed grain.
    for (let i = 0; i < 9; i++) {
      const x = random() * 7 - 3.5,
        z = 11 + random() * 11,
        h = 2.4 + random() * 1.5
      const tone = i % 2 ? 0xe1af54 : 0xf5d78b
      b.beam(f(x, -6, z), f(x, h * 0.6, z), 1.43, 1.1, tone, 12, 'bark')
      b.beam(f(x, h * 0.6, z), f(x, h, z), 1.1, 0.13, tone, 12, 'bark')
      b.beam(f(x, h * 0.6 - 0.09, z), f(x, h * 0.6, z), 1.15, 1.15, timber, 12, 'trim', MID)
    }
  }
  for (const side of [-1, 1]) {
    let previous
    for (let s = 1700; s < 3100; s += 5) {
      if ((side > 0 && s < 2090) || s % 155 < 32) {
        previous = null
        continue
      }
      const p = track.sample(s, side * 12.7)
      b.beam([p.x, p.y - 5, p.z], [p.x, p.y + 0.7, p.z], 0.16, 0.115, oak, 5)
      if (previous)
        for (const dy of [0.38, -0.26]) {
          b.beam([previous.x, previous.y + dy, previous.z], [p.x, p.y + dy, p.z], 0.12, 0.12, oak, 4)
        }
      previous = p
    }
  }
}

export function hamlet(group, track, software, batch) {
  const b = batch || villageBatch(group, software)
  const random = randomSource(8729)
  const shade = contactPainter(group)
  const houses = []
  for (const side of [-1, 1]) {
    for (let s = 17; s < track.length - 12; s += 14.5 + random() * 3) {
      if (s > 650 && s < 3200) continue
      if (Math.abs(track.gap(s - (side > 0 ? 36 : 4000))) < 37) continue
      if (track.cuts.some(c => side === c.side && s > c.start - 27 && s < c.end + 24)) continue
      if (Math.abs(track.bend(s)) > 0.016 || random() < 0.12) continue
      const p = track.sample(s, side * (17.1 + random() * 1.7))
      houses.push({ side, s })
      shade(p, 10, 0.89)
      house(b, p, side, random, false, random() < 0.44)
    }
  }
  farmyard(b, track, random, shade)
  orchard(b, track, software, shade, houses)
  const terrain = group.getObjectByName('Bellfort · strip fields')
  if (terrain) terrain.geometry.attributes.color.needsUpdate = true
  if (!batch) return b.finish(track)
}
