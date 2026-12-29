import * as T from 'three'
import { at, batches, frame, MID, randomSource, tau } from './lido-batch.js'
import { courseTextures } from './textures.js'

const { sin, cos, PI } = Math
const ivory = 0xffefd4, steel = 0x30404c, signal = 0xf54c21, zinc = 0x918f83, aqua = 0x1b939a

// Only stream the charts used here. Coast's sky shader already intersects
// the sea at y=0, so the breakers and pier boots meet animated water.
function materials(group, software) {
  const loader = courseTextures(group)
  const map = (name, colour = true) => {
    const m = loader.load('/lido/' + name + '.webp')
    if (colour) m.colorSpace = T.SRGBColorSpace
    m.wrapS = m.wrapT = T.RepeatWrapping
    m.anisotropy = 4
    return m
  }
  const shared = { vertexColors: true, side: T.DoubleSide }
  const lambert = options => new T.MeshLambertMaterial({ ...shared, ...options })
  const coating = options => software ? lambert() : new T.MeshStandardMaterial({ ...shared, ...options })
  const decal = options => new T.MeshBasicMaterial({
    ...shared, transparent: true, depthWrite: false, forceSinglePass: true, ...options
  })
  return {
    trim: lambert(),
    canvas: lambert({ emissive: 0x200b02 }),
    pearl: coating({ metalness: 0.22, roughness: 0.36 }),
    glass: coating({ metalness: 0.72, roughness: 0.15 }),
    enamel: new T.MeshBasicMaterial(shared),
    crag: lambert({ map: map('stone04'), normalMap: software ? null : map('relief04', false) }),
    grass: lambert({ map: map('turf') }),
    leaf: lambert({ map: map('groves'), alphaTest: 0.4 }),
    surf: decal({ map: map('surf') }),
    shade: decal({ map: map('canopy', false), color: 0x142034, polygonOffset: true, polygonOffsetFactor: -1 })
  }
}

function piers(b, track) {
  // Continuous side girders tie the turbine crossing to its concrete pier caps.
  for (let s = 3240; s < 4200; s += 6) {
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
    // Opening straight runs directly below the stay bridge.
    if (s > 2042 && s < 2132) continue
    const cut = track.branch(s)
    for (const route of cut && s > cut.start + 38 && s < cut.end - 38 ? [0, cut.route] : [0]) {
      const p = track.sample(s, 0, route)
      const f = frame([p.x, 0, p.z], p.heading)
      const h = p.y - 1.6
      const w = route ? 2.6 : cut ? 3.9 : 7.4
      b.box(f(0, h), 2 * w, 1.8, 3.2, zinc, p.heading)
      b.box(f(0, 0.45), 1.4 * w + 2, 2.2, 5.2, steel, p.heading)
      for (const side of [-1, 1]) {
        b.beam(f(side * w * 0.4, 0), f(side * w * 0.4, h), 1.45, 1.1, 0xb4b2a8, 8)
        if (h > 12 && !cut) b.beam(f(side * w * 0.4, h - 8), f(side * w * 0.9, h), 0.84, 1.1, zinc)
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
      for (const direction of [-1, 1]) for (let j = 0; j < 8; j++) {
        const a = f(side * (4.4 + j * 0.88), 43.6 - j * 2.85)
        const d = at(track, s + direction * (56 - j * 6), side * 10.3, -0.5)
        b.beam(a, d, 0.125, 0.125, ivory, 5)
      }
    }
    for (const [h, w] of [[15, 26], [43, 10]]) b.box(f(0, h), w, 1.75, 2.2, signal, p.heading, 'canvas')
  }
}

function islands(b, software) {
  const rand = randomSource(28364)
  const island = (x, z, radius, height) => {
    const rings = [[], [], [], [], [], [], []]
    const n = software ? 36 : 60
    const phase = rand() * tau
    for (let i = 0; i <= n; i++) {
      const a = tau * i / n
      const r = radius * (0.94 + 0.039 * cos(a * 9) + 0.021 * sin(a * 17 + phase))
      const h = height * (0.93 + 0.055 * sin(5 * a) + 0.015 * cos(15 * a))
      const put = (k, d, y, v, lum) => {
        const px = x + cos(a) * d, pz = z + sin(a) * d
        rings[k].push([px, y, pz, i * radius / n, v, lum])
      }
      put(0, r + 4, 0.15, 0, 0.9)
      put(1, r, 0.15, 1, 1)
      put(2, r, -0.3, 0, 0.36)
      put(3, r * (0.88 + 0.04 * cos(a * 13)), h * 0.44, h * 0.057, 0.78)
      put(4, r * 0.73, h, h * 0.14, 1)
      put(5, r * 0.57, height, h * 0.14 + 1, 0.93)
      put(6, 0, height, h * 0.14 + radius * 0.1, 0.83)
      if (i % 2 === 0 && i < n) {
        const f = frame([x + cos(a) * r * 0.56, height - 0.5, z + sin(a) * r * 0.56], a)
        const h = rand() * 4 + 2
        b.face([f(0, 0, -3), f(0, 0, 3), f(0, h, 3), f(0, h, -3)], 0xc9dd9b, 'leaf', [0.003, 0.753, 0.247, 0.997])
      }
    }
    b.sheet(rings.slice(0, 2), 0xd7f9ff, 'surf')
    b.sheet(rings.slice(2, 5), 0xd8cdba, 'crag')
    b.sheet(rings.slice(4), 0xc2d88b, 'grass')
  }
  for (const p of [
    [-531, -425, 74, 68], [-704, -557, 50, 113], [-510, -654, 97, 87],
    [-805, -267, 68, 46], [-609, -124, 59, 54], [-288, -204, 65, 88],
    [-229, 39, 90, 57], [221, 113, 120, 34], [335, -282, 46, 17],
    [567, -495, 55, 28], [550, -232, 32, 12], [788, -126, 70, 76],
    [287, 353, 37, 82], [43, 576, 96, 68], [-113, 471, 85, 34], [-477, 444, 69, 17]
  ]) island(...p)
  const f = frame([-531, 68, -425], 0)
  for (let i = 0; i < 7; i++)
    b.beam(f(0, i * 6), f(0, i * 6 + 6), 7 - i * 0.5, 6.5 - i * 0.5, i % 2 ? signal : ivory, 32, 'pearl')
  b.beam(f(0, 42), f(0, 43), 5.2, 5.2, steel, 24)
  b.beam(f(0, 43), f(0, 48), 3, 3, 0xffea9a, 24, 'enamel')
  b.beam(f(0, 48), f(0, 51), 4, 0.12, signal, 24, 'canvas')
  for (let i = 0; i < 12; i++) {
    const x = 3.1 * sin(tau * i / 12), z = 3.1 * cos(tau * i / 12)
    b.beam(f(x, 43, z), f(x, 48, z), 0.17, 0.17, steel)
  }
}

function turbines(b) {
  const rand = randomSource(6345)
  for (const [x, z, h] of [
    [765, 41, 85], [683, 208, 102], [558, 253, 118], [461, 372, 136],
    [431, 516, 118], [302, 585, 107], [175, 646, 92], [550, 52, 113],
    [436, 12, 92], [858, 207, 79], [721, 354, 89], [600, 469, 78]
  ]) {
    const yaw = 0.9
    const f = frame([x, 0, z], yaw)
    b.beam(f(0, 0), f(0, 10), 5, 4, 0xffb639, 14)
    b.beam(f(0, 9.4), f(0, 10), 6.7, 6.7, steel, 16)
    for (let j = 0; j < 12; j++) {
      const post = (k, y) => f(6.3 * cos(k * tau / 12), y, 6.3 * sin(k * tau / 12))
      b.beam(post(j, 10), post(j, 11.4), 0.105, 0.105, signal, 4)
      b.beam(post(j, 11.4), post(j + 1, 11.4), 0.105, 0.105, signal, 4)
    }
    b.beam(f(0, 10), f(0, h), 4, 1.65, ivory, 16, 'pearl')
    b.box(f(0, h, -2), 4.4, 4.8, 12, ivory, yaw, 'pearl')
    b.box(f(0, h + 2.6, -6), 0.9, 0.6, 1.1, 0xff4028, yaw, 'enamel')
    b.beam(f(0, h, 3), f(0, h, 8), 3, 0.65, ivory, 18, 'pearl')
    const phase = rand() * tau
    b.rig('Wind rotor', 'pearl', rotor => {
      for (let i = 0; i < 3; i++) {
        const a = tau * i / 3
        const point = (u, v, w) => [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a), w, u, v]
        const section = (v, u, width, t) => [
          point(u - width, v, -t), point(u + width, v, t), point(u, v, 1.3 * t), point(u - width, v, -t)
        ]
        const tip = section(39, 2, 0.69, 0.19)
        rotor.sheet([section(1, 0, 1.1, 0.93), section(9, -0.8, 2.4, 0.63), section(24, 0, 1.6, 0.42), tip], 0xb0bbc2)
        rotor.sheet([tip, section(43, 3, 0.12, 0.06)], signal)
      }
    }, (mesh, time) => {
      mesh.position.set(...f(0, h, 5.5))
      mesh.rotation.set(0, -yaw, phase + time * 0.94, 'YXZ')
    }, 372)
  }
}

function locks(b, track) {
  // Tidal lock control stations, service catwalks and overhead gantries.
  for (const s of [34, 274, 2810, 3050, 4780, 4940, 5155, 5300]) {
    const p = track.sample(s)
    const f = frame([p.x, p.y, p.z], p.heading)
    for (const side of [-1, 1]) {
      const x = side * 14
      b.box(f(x, 2.5 - p.y / 2), 4.5, p.y + 6, 7.5, zinc, p.heading)
      b.box(f(x, 8.3), 3.9, 6, 5, aqua, p.heading, 'canvas')
      b.box(f(x, 11.7), 6.4, 0.8, 7.2, ivory, p.heading)
      b.box(f(x, 13.35), 5.7, 2.8, 6.4, 0x234255, p.heading, 'glass')
      b.box(f(x, 14.95), 6.4, 0.49, 7.2, ivory, p.heading)
      for (const d of [-2.8, -1.4, 0, 1.4, 2.8]) b.box(f(x + d, 13.35, 3.23), 0.12, 2.82, 0.14, ivory, p.heading, 'trim', MID)
      for (let i = 0; i < 4; i++) b.box(f(x, 0.57 + i * 1.2, 3.81), 4.1, 0.32, 0.19, signal, p.heading)
    }
    for (const z of [-1.4, 1.4]) {
      for (const h of [10, 12.6]) b.box(f(0, h, z), 27, 0.47, 0.5, aqua, p.heading, 'canvas')
      for (let i = 0; i < 10; i++) b.beam(f(i * 2.4 - 12, i % 2 ? 10 : 12.6, z),
        f(i * 2.4 - 9.6, i % 2 ? 12.6 : 10, z), 0.17, 0.17, aqua)
    }
    for (const x of [-8, -4, 0, 4, 8]) b.box(f(x, 9.74), 2.9, 0.27, 2.3, 0xbcfff8, p.heading, 'enamel')
  }
}

export function addDelta(group, track, software) {
  const b = batches(group, materials(group, software))
  piers(b, track)
  islands(b, software)
  turbines(b)
  locks(b, track)
  return b.finish(track)
}
