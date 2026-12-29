import * as T from 'three'
import { at, batches, frame, MID, randomSource, tau } from './lido-batch.js'
import { finishBuild } from './build-steps.js'
import { nursery } from './lido-plants.js'
import { courseTextures } from './textures.js'

const { sin, cos } = Math
const ivory = 0xffefd4,
  steel = 0x30404c,
  signal = 0xf54c21,
  zinc = 0x918f83,
  aqua = 0x1b939a

// Only stream the charts used here. Coast's sky shader already intersects
// the sea at y=0, so the breakers and pier boots meet animated water.
function materials(group, software) {
  const loader = courseTextures(group)
  const map = (name, colour = true) => {
    const m = loader.load((name.startsWith('/') ? name : '/lido/' + name) + '.webp')
    if (colour) m.colorSpace = T.SRGBColorSpace
    m.wrapS = m.wrapT = T.RepeatWrapping
    m.anisotropy = 4
    return m
  }
  const shared = { vertexColors: true, side: T.DoubleSide }
  const lambert = options => new T.MeshLambertMaterial({ ...shared, ...options })
  const coating = options => (software ? lambert() : new T.MeshStandardMaterial({ ...shared, ...options }))
  const decal = options =>
    new T.MeshBasicMaterial({
      ...shared,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      ...options
    })
  return {
    trim: lambert(),
    masonry: software
      ? lambert({ map: map('/road/sections/slab-diff') })
      : new T.MeshStandardMaterial({
          ...shared,
          map: map('/road/sections/slab-diff'),
          normalMap: map('/road/sections/slab-normal', false),
          normalScale: new T.Vector2(0.62, 0.62),
          roughness: 0.91
        }),
    canvas: lambert({ emissive: 0x200b02 }),
    pearl: coating({ metalness: 0.22, roughness: 0.36 }),
    glass: coating({ metalness: 0.72, roughness: 0.15 }),
    enamel: new T.MeshBasicMaterial(shared),
    crag: lambert({ map: map('stone04'), normalMap: software ? null : map('relief04', false) }),
    grass: lambert({ map: map('turf') }),
    leaf: new T.MeshBasicMaterial({ ...shared, map: map('groves'), alphaTest: 0.47 }),
    surf: decal({ map: map('surf') }),
    shade: decal({ map: map('canopy', false), color: 0x142034, polygonOffset: true, polygonOffsetFactor: -1 })
  }
}

function* piers(b, track) {
  // Continuous side girders tie the turbine crossing to its concrete pier caps.
  for (let s = 3240; s < 4200; s += 6) {
    if (s % 192 === 0) yield
    if (track.branch(s) || track.branch(s + 6)) continue
    for (const side of [-1, 1]) {
      const edge = (ds, y) => at(track, s + ds, side * 8.8, y)
      b.face([edge(0, -2.9), edge(6, -2.9), edge(6, -0.4), edge(0, -0.4)], steel)
      b.beam(edge(0, -2.8), edge(6, -2.8), 0.19, 0.19, ivory, 4)
      b.beam(edge(0, -2.8), edge(0, -0.45), 0.16, 0.16, zinc, 4)
      if (s % 24 === 0) b.beam(edge(0, -2.8), edge(6, -0.45), 0.16, 0.16, signal, 4)
    }
  }
  for (let s = 8; s < track.length; s += 37) {
    if ((s - 8) % (37 * 24) === 0) yield
    // Opening straight runs directly below the stay bridge.
    if (s > 2042 && s < 2132) continue
    const cut = track.branch(s)
    for (const route of cut && s > cut.start + 38 && s < cut.end - 38 ? [0, cut.route] : [0]) {
      const p = track.sample(s, 0, route)
      const f = frame([p.x, 0, p.z], p.heading)
      const h = p.y - 1.6
      const w = route ? 2.6 : cut ? 3.9 : 7.4
      // With a 720 m draw distance, opposing sections of the lap remain
      // visible beyond the 294 m trim range. Match the deck even at the
      // corners of the frustum on reduced-resolution presets.
      const supportRange = 1370
      b.box(f(0, h), 2 * w, 1.8, 3.2, 0xb0b7b5, p.heading, 'trim', supportRange)
      if (!cut && h > 10) b.box(f(0, h - 1.02), 2 * w + 0.18, 0.26, 3.48, steel, p.heading)
      b.box(f(0, 0.45), 1.4 * w + 2, 2.2, 5.2, steel, p.heading, 'trim', supportRange)
      for (const side of [-1, 1]) {
        b.beam(f(side * w * 0.4, 0), f(side * w * 0.4, h), 1.45, 1.1, 0xb4b2a8, 8, 'trim', supportRange)
        if (h > 12 && !cut)
          b.beam(f(side * w * 0.4, h - 8), f(side * w * 0.9, h), 0.84, 1.1, zinc, 6, 'trim', supportRange)
      }
    }
  }
  for (const s of [2024, 2142]) {
    const p = track.sample(s)
    const f = frame([p.x, p.y, p.z], p.heading)
    for (const side of [-1, 1]) {
      const x = 12.8 * side
      b.box(f(x, 1 - p.y), 6, 3, 8, steel, p.heading)
      b.beam(f(x, -p.y), f(x, 19), 2.4, 1.5, signal, 10, 'canvas')
      b.beam(f(x, 19), f(4 * side, 45), 1.52, 0.98, signal, 10, 'canvas')
      b.beam(f(4 * side, 44.6), f(4 * side, 45.6), 1, 0.86, 0xff3719, 10, 'enamel')
      for (const direction of [-1, 1])
        for (let j = 0; j < 8; j++) {
          const a = f(side * (4.4 + j * 0.88), 43.6 - j * 2.85)
          const d = at(track, s + direction * (56 - j * 6), side * 10.3, -0.5)
          b.beam(a, d, 0.125, 0.125, ivory, 5)
          const socket = d.map((v, k) => v + (a[k] - v) * 0.075)
          b.beam(d, socket, 0.28, 0.18, steel, 6)
          b.box(d, 0.86, 1.1, 1.42, zinc, track.sample(s + direction * (56 - j * 6)).heading)
        }
    }
    for (const [h, w] of [
      [15, 26],
      [43, 10]
    ]) {
      b.box(f(0, h), w, 1.75, 2.2, 0xab3421, p.heading, 'canvas')
      for (const side of [-1, 1]) {
        b.box(f(0, h + side * 0.84), w, 0.26, 2.67, signal, p.heading, 'canvas')
        for (let x = 1; x < w * 0.5; x += 2) b.box(f(x * side, h), 0.22, 1.55, 2.45, 0xd25136, p.heading)
      }
    }
  }
}

function* islands(b, software, track) {
  const { foliage, bush } = nursery(b, track, 1642)
  const scrub = randomSource(7439)
  const rand = randomSource(28364)
  const island = (x, z, radius, height) => {
    const rings = Array.from({ length: 11 }, () => [])
    const n = software ? 48 : 80
    const phase = rand() * tau
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n
      const r = radius * (0.94 + 0.039 * cos(a * 9) + 0.021 * sin(a * 17 + phase))
      const h = height * (0.93 + 0.055 * sin(5 * a) + 0.015 * cos(15 * a))
      const put = (k, d, y, v, lum) => {
        const px = x + cos(a) * d,
          pz = z + sin(a) * d
        rings[k].push([px, y, pz, (i * radius) / n, v, lum])
      }
      put(0, r + 4, 0.15, 0, 0.9)
      put(1, r, 0.15, 1, 1)
      // Scoured intertidal band, then a projecting shelf over a dark joint.
      // Correlated grooves carry the erosion vertically across courses.
      const fault = Math.max(0, sin(15 * a + phase) + 0.56 * cos(31 * a)) ** 2
      const wall = r * (0.77 - 0.032 * fault + 0.028 * cos(6 * a))
      const cap = r * (0.655 + 0.045 * sin(13 * a))
      const level = 0.98 - fault * 0.21
      put(2, r, -0.42, 0, 0.26)
      put(3, r * 0.94, h * 0.09, h * 0.012, 0.47)
      put(4, wall + r * 0.063, h * 0.26, h * 0.034, level * 0.83)
      put(5, wall, h * 0.37, h * 0.05, level * 0.48)
      put(6, wall + r * 0.024, h * 0.42, h * 0.055, level * 0.64)
      put(7, cap + r * 0.03, h * 0.92, h * 0.13, level)
      put(8, cap, h, h * 0.14, level * 0.93)
      put(9, r * 0.54, height, h * 0.14 + 1, 0.68)
      put(10, 0, height, h * 0.14 + radius * 0.1, 0.94)
      if (i < n && scrub() < 0.68) {
        const radius = r * (0.24 + scrub() * 0.26)
        const pos = [x + radius * cos(a), height - 0.4, z + radius * sin(a)]
        const size = (3.1 + scrub() * 6) * (0.85 + 0.22 * sin(a * 5))
        foliage(pos, size * 0.64, size, Math.floor(scrub() * 3), 3, 0.74)
        if (i % 2 === 0) bush([pos[0] + 1.8, height - 0.23, pos[2] - 1.7], 2.2, size * 0.59, 4, MID)
        const f = frame([pos[0], height + 0.052, pos[2]], a)
        b.face(
          [f(-size, 0, -size), f(size, 0, -size), f(size, 0, size), f(-size, 0, size)],
          0x888888,
          'shade',
          [0.51, 0.01, 0.99, 0.49]
        )
      }
    }
    b.sheet(rings.slice(0, 2), 0xd7f9ff, 'surf')
    b.sheet(rings.slice(2, 9), 0xb7baae, 'crag')
    b.sheet(rings.slice(8), 0x9ab261, 'grass')
  }
  for (const p of [
    [-531, -425, 74, 68],
    [-704, -557, 50, 113],
    [-510, -654, 97, 87],
    [-805, -267, 68, 46],
    [-609, -124, 59, 54],
    [-288, -204, 65, 88],
    [-229, 39, 90, 57],
    [221, 113, 120, 34],
    [335, -282, 46, 17],
    [567, -495, 55, 28],
    [550, -232, 32, 12],
    [788, -126, 70, 76],
    [287, 353, 37, 82],
    [43, 576, 96, 68],
    [-113, 471, 85, 34],
    [-477, 444, 69, 17]
  ]) {
    island(...p)
    yield
  }
  // Lantern windows, projecting balcony, lightning conductor and guardrail.
  const f = frame([-531, 68, -425], 0)
  for (let i = 0; i < 7; i++)
    b.beam(f(0, i * 6), f(0, i * 6 + 6), 7 - i * 0.5, 6.5 - i * 0.5, i % 2 ? signal : ivory, 32, 'pearl')
  b.beam(f(0, 42), f(0, 43), 5.2, 5.2, steel, 24)
  b.beam(f(0, 43), f(0, 48), 3, 3, 0xffea9a, 24, 'enamel')
  b.beam(f(0, 48), f(0, 51), 4, 0.12, signal, 24, 'canvas')
  b.beam(f(0, 51), f(0, 55), 0.11, 0.055, steel)
  b.beam(f(0, 42.98), f(0, 43.02), 5.2, 0.01, steel, 32)
  for (let i = 0; i < 24; i++) {
    const pos = (j, h) => f(4.93 * sin((tau * j) / 24), h, 4.93 * cos((tau * j) / 24))
    b.beam(pos(i, 43), pos(i, 44.46), 0.066, 0.066, steel, 4)
    b.beam(pos(i, 44.46), pos(i + 1, 44.46), 0.078, 0.078, steel, 4)
  }
  for (let i = 0; i < 12; i++) {
    const x = 3.1 * sin((tau * i) / 12),
      z = 3.1 * cos((tau * i) / 12)
    b.beam(f(x, 43, z), f(x, 48, z), 0.17, 0.17, steel)
  }
}

function* turbines(b) {
  const rand = randomSource(6345)
  for (const [x, z, h] of [
    [765, 41, 85],
    [683, 208, 102],
    [558, 253, 118],
    [461, 372, 136],
    [431, 516, 118],
    [302, 585, 107],
    [175, 646, 92],
    [550, 52, 113],
    [436, 12, 92],
    [858, 207, 79],
    [721, 354, 89],
    [600, 469, 78]
  ]) {
    const yaw = 0.9
    const f = frame([x, 0, z], yaw)
    b.beam(f(0, 0), f(0, 10), 5, 4, 0xffb639, 14)
    b.beam(f(0, 9.4), f(0, 10), 6.7, 6.7, steel, 16)
    for (let j = 0; j < 12; j++) {
      const post = (k, y) => f(6.3 * cos((k * tau) / 12), y, 6.3 * sin((k * tau) / 12))
      b.beam(post(j, 10), post(j, 11.4), 0.105, 0.105, signal, 4)
      b.beam(post(j, 11.4), post(j + 1, 11.4), 0.105, 0.105, signal, 4)
    }
    b.beam(f(0, 10), f(0, h), 4, 1.65, 0xc5d1d6, 24, 'pearl')
    // Flange rings, a contrast band and louvred nacelle cooling vents.
    for (let j = 1; j <= 4; j++) {
      const y = 10 + ((h - 10) * j) / 5
      const r = 4 - (2.35 * j) / 5 + 0.055
      b.beam(f(0, y), f(0, y + 0.24), r, r, 0x728994, 20, 'pearl')
    }
    b.beam(f(0, h - 5), f(0, h - 4), 1.86, 1.84, signal, 20, 'pearl')
    b.beam(f(0, h - 3.9), f(0, h - 2), 1.86, 1.84, steel, 20, 'pearl')
    b.box(f(0, h, -2), 4.4, 4.8, 12, ivory, yaw, 'pearl')
    b.box(f(0, h + 2.6, -6), 0.9, 0.6, 1.1, 0xff4028, yaw, 'enamel')
    b.beam(f(0, h, 3), f(0, h, 8), 3, 0.65, ivory, 18, 'pearl')
    b.box(f(0, h, -8.1), 3.95, 3.3, 0.3, steel, yaw, 'pearl')
    for (const side of [-1, 1]) {
      b.box(f(2.23 * side, h, -5.4), 0.11, 1.97, 3.74, 0x415261, yaw, 'pearl')
      for (let j = -2; j <= 2; j++)
        b.box(f(2.31 * side, h + j * 0.39, -5.4), 0.16, 0.13, 3.76, 0x8999a0, yaw, 'pearl', MID)
      b.box(f(2.23 * side, h, 1), 0.12, 0.71, 5.4, signal, yaw, 'pearl')
    }
    b.beam(f(0, h + 2.3, -6), f(0, h + 5, -6), 0.13, 0.1, steel, 5)
    b.beam(f(0, h + 5, -6), f(0, h + 5.55, -6), 0.22, 0.23, 0xff5030, 6, 'enamel')
    const phase = rand() * tau
    b.rig(
      'Wind rotor',
      'pearl',
      rotor => {
        for (let i = 0; i < 3; i++) {
          const a = (tau * i) / 3
          const point = (u, v, w) => [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a), w, u, v]
          const section = (v, u, width, t) => [
            point(u - width, v, -t),
            point(u - 0.44 * width, v, 0.62 * t),
            point(u + width, v, t),
            point(u, v, 1.46 * t),
            point(u - 0.9 * width, v, t),
            point(u - width, v, -t)
          ]
          const tip = section(39, 2, 0.69, 0.19)
          rotor.sheet([section(1, 0, 1.1, 0.93), section(4, 0, 1.2, 0.84)], 0x566776)
          rotor.sheet(
            [
              section(4, 0, 1.2, 0.84),
              section(9, -0.8, 2.4, 0.63),
              section(24, 0, 1.6, 0.42),
              section(34, 1.2, 1, 0.26),
              tip
            ],
            0xacbdca
          )
          rotor.sheet([tip, section(43, 3, 0.12, 0.06)], signal)
        }
      },
      (mesh, time) => {
        mesh.position.set(...f(0, h, 5.5))
        mesh.rotation.set(0, -yaw, phase + time * 0.94, 'YXZ')
      },
      448
    )
    yield
  }
}

function* locks(b, track) {
  // Stagger the radio mast, viewing room and equipment shelter
  // between successive spans. The walking deck stays above the jump envelope.
  const spans = [34, 274, 2810, 3050, 4780, 4940, 5155, 5300]
  for (const [index, s] of spans.entries()) {
    if (index % 2 === 0) yield
    const p = track.sample(s)
    const f = frame([p.x, p.y, p.z], p.heading)
    const beam = (a, c, r, paint, near = 0) => b.beam(f(...a), f(...c), r, r, paint, 5, 'trim', near)
    const box = (x, y, z, w, h, d, paint, finish = 'trim', range = 0, ao = 0.64) =>
      b.box(f(x, y, z), w, h, d, paint, p.heading, finish, range, ao)
    const paint = [aqua, 0xe8eddb, 0xcb4c2d, 0x358087][index % 4]
    for (const side of [-1, 1]) {
      const x = side * 15
      const control = side === (index % 2 ? 1 : -1)
      box(x, 2.5 - p.y / 2, 0, 5.4, p.y + 6, 8, 0xb0aba1, 'masonry')
      box(x, 5.4, 0, 6.1, 0.56, 8.5, 0xd5cdbb, 'masonry')
      box(x, 8.3, 0, 4.6, 5.8, 5.8, paint, 'canvas', 0, 0.34)
      // Folded steel sheet joints, door jambs and hazard stencil panel.
      for (let i = -6; i <= 6; i++) box(x + i * 0.35, 8.32, 2.91, 0.033, 5.42, 0.046, 0x667677, 'trim', MID)
      box(x, 10.03, 3, 3.26, 0.94, 0.19, steel)
      box(x, 10.03, 3.11, 3.02, 0.76, 0.05, 0xf0ae28, 'canvas')
      for (let i = -2; i <= 2; i++) {
        const left = x + i * 0.52 - 0.29
        b.face(
          [
            f(left, 9.65, 3.15),
            f(left + 0.25, 9.65, 3.15),
            f(left + 0.6, 10.4, 3.15),
            f(left + 0.35, 10.4, 3.15)
          ],
          steel
        )
      }
      box(x, 11.42, 0, 7.4, 0.62, 8.35, steel)
      box(x, 11.78, 0, 7.52, 0.21, 8.47, ivory)
      // Corbelled platform, equipment room grille and rubber fenders.
      for (const d of [-1, 1]) {
        for (const y of [1.1, 3.54]) box(x + 2.25 * d, y, 4.15, 0.41, 2.21, 0.38, 0x2a2b28)
        beam([x + 2 * d, 8.86, 2.12], [x + 3.36 * d, 11.38, 3.73], 0.18, steel)
        box(x + 2.42 * d, 8.56, 3.04, 0.22, 5.51, 0.25, steel)
        box(x + 2.46 * d, 8.56, 3.24, 0.13, 5.51, 0.15, 0xee9822)
      }
      box(x, 7.8, 2.93, 3.22, 2.58, 0.12, steel)
      for (let j = 0; j < 10; j++) box(x, 6.78 + j * 0.23, 3.05, 3.04, 0.085, 0.18, zinc, 'trim', MID)
      box(x, 4.87, 4.07, 4.12, 0.14, 0.09, signal)
      for (const d of [-1, 1]) {
        box(x + d * 1.75, 4.88, 4.17, 0.38, 0.19, 0.25, 0xffc78b, 'enamel')
        box(x + d * 1.6, 2.55, 4.06, 0.081, 4.06, 0.15, zinc, 'trim', MID)
      }
      // Maintenance access ladder with corroded lower rungs.
      for (const d of [-1, 1]) box(x + d * 0.53, 2.16, 4.25, 0.088, 5.57, 0.09, 0xf4ad27)
      for (let i = 0; i < 12; i++)
        box(x, 0.32 + i * 0.38, 4.23, 1.04, 0.084, 0.09, i < 3 ? zinc : 0xe8b547, 'trim', MID)
      if (control) {
        box(x, 13.58, 0, 5.9, 3.5, 6.4, 0x486576, 'glass')
        for (let i = 0; i < 4; i++) {
          const left = x - 2.92 + i * 1.46
          b.face(
            [
              f(left, 12.8, 3.21),
              f(left + 1.46, 12.8, 3.21),
              f(left + 1.46, 15.2, 3.21),
              f(left, 15.2, 3.21)
            ],
            [0x97bfd1, 0x6d96ad, 0xa6b7b7, 0x82afd1][i],
            'glass',
            null,
            0.87,
            0.33
          )
          box(left + 0.73, 14.67, 3.26, 1.41, 0.048, 0.06, 0x9faeba)
        }
        for (const d of [-1, 1]) {
          for (let i = -2; i <= 2; i++) {
            box(x + i * 1.46, 13.53, 3.21 * d, 0.12, 3.56, 0.22, ivory)
            box(x + 2.96 * d, 13.53, i * 1.6, 0.21, 3.56, 0.13, ivory)
          }
        }
        box(x, 12.35, 0, 6.05, 0.94, 6.63, paint, 'canvas')
        box(x, 15.27, 0, 7.11, 0.32, 7.75, steel)
        box(x, 15.54, 0, 7.29, 0.23, 7.88, ivory)
        box(x + side * 1.2, 16.11, 0, 1.9, 1.1, 2.5, 0xa5aba2)
        beam([x, 15.59, 0], [x, 21 + index * 0.49, 0], 0.12, steel)
        for (const y of [18, 20]) beam([x - 1.38, y, 0], [x + 1.38, y, 0], 0.071, ivory)
        box(x, 21 + index * 0.49, 0, 0.38, 0.51, 0.38, signal, 'enamel')
      } else {
        box(x, 12.95, 0, 3.3, 2.14, 5, 0xc2c6c8, 'masonry')
        for (let i = -2; i <= 2; i++) box(x + i * 0.55, 13.12, 2.54, 0.26, 1.37, 0.16, steel)
        box(x, 14.17, 0, 3.61, 0.31, 5.32, signal)
      }
      for (let i = -3; i <= 3; i++) box(x + i, 12.44, 4.09, 0.07, 1.26, 0.07, steel, 'trim', MID)
      for (const y of [12.5, 13]) box(x, y, 4.09, 7.21, 0.079, 0.076, 0xffb323, 'trim', MID)
    }
    box(0, 10.21, 0, 26, 0.32, 2.81, 0x273e42)
    for (const z of [-1.4, 1.4]) {
      for (const h of [10, 12.6]) box(0, h, z, 27, 0.47, 0.5, paint, 'canvas')
      for (let i = 0; i < 10; i++) {
        beam([i * 2.4 - 12, i % 2 ? 10 : 12.6, z], [i * 2.4 - 9.6, i % 2 ? 12.6 : 10, z], 0.16, paint)
        box(i * 2.4 - 12, i % 2 ? 10 : 12.6, z, 0.56, 0.69, 0.61, steel, 'trim', MID)
      }
      for (const y of [10.89, 11.43]) box(0, y, z * 1.14, 26, 0.077, 0.078, 0xffb435, 'trim', MID)
    }
    for (const x of [-8, -4, 0, 4, 8]) {
      box(x, 9.74, 0, 2.9, 0.31, 2.3, steel)
      box(x, 9.56, 0, 2.4, 0.09, 1.88, 0xcffbff, 'enamel')
    }
  }
}

export function addDelta(group, track, software) {
  return finishBuild(addDeltaSteps(group, track, software))
}

export function* addDeltaSteps(group, track, software) {
  const b = batches(group, materials(group, software))
  yield* piers(b, track)
  yield* islands(b, software, track)
  yield* turbines(b)
  yield* locks(b, track)
  yield
  return b.finish(track)
}
