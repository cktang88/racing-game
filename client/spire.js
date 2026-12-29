import * as T from 'three'
import { courseTextures, texture } from './textures.js'
import { finishBuild } from './build-steps.js'

const { sin, cos, min, max, floor, hypot, abs, exp } = Math
const saturate = x => min(1, max(0, x))

function generator(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Sample both decks. The lower carriageway sets the terrain ceiling at
// crossings. The high bridge casts shade in the valley but never lifts it.
function contours(track) {
  const bins = new Map()
  const key = (x, z) => floor(x / 48) + 128 * floor(z / 48)
  function add(p, width, high) {
    const k = key(p.x, p.z)
    const mark = { ...p, width, high }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const index = k + i + 128 * j
        if (!bins.has(index)) bins.set(index, [])
        bins.get(index).push(mark)
      }
  }
  for (let s = 0; s < track.length; s += 5) add(track.sample(s), 10, s > 1875 && s < 2270)
  for (const cut of track.cuts)
    for (let s = cut.start; s < cut.end; s += 4) add(track.sample(s, 0, cut.route), 4, false)
  return (x, z) => {
    let ceiling = Infinity, nearest = Infinity, grade = 0, shadow = 0
    const entries = bins.get(key(x, z))
    if (entries) for (const p of entries) {
      const dx = p.x - x, dz = p.z - z
      if (dx * dx + dz * dz > 2304) continue
      const d = Math.sqrt(dx * dx + dz * dz) - p.width
      shadow = max(shadow, saturate(1 - (d + 2) / 12) * (p.high ? 0.38 : 1))
      if (p.high) continue
      if (d < nearest) {
        nearest = d
        grade = p.y
      }
      ceiling = min(ceiling, p.y - 2.8 + max(0, d - 7) * 2.2)
    }
    return { ceiling, nearest, grade, shadow }
  }
}

const crags = [
  [318, -205, 318, 86, 102], [350, -179, 218, 98, 90],
  [-334, 179, 87, 97, 92], [-346, -178, 104, 111, 105],
  [-136, 90, 76, 94, 153], [271, 80, 151, 155, 143],
  [-86, -427, 202, 190, 141], [511, 229, 168, 132, 152]
]

function relief(x, z) {
  let h = 4
  for (const [cx, cz, height, rx, rz] of crags) {
    const dx = (x - cx) / rx, dz = (z - cz) / rz
    h += height * exp(-1.38 * (dx * dx + dz * dz))
  }
  const radius = hypot(x, z * 1.14)
  const range = saturate((radius - 446) / 256)
  h += range * (190 + 85 * sin(x * 0.023 + 10 * cos(z * 0.008)) + 38 * sin(z * 0.062))
  const ridges = 0.32 * sin(x * 0.061) * cos(z * 0.083) + 0.19 * cos(z * 0.14 + 0.083 * x)
    + 0.13 * sin(x * 0.36 + z * 0.17) + 0.1 * cos(z * 0.57 - x * 0.65)
  return h + (12 + 0.21 * h) * ridges
}

function* massif(group, rock, contour, software) {
  const step = software ? 8 : 5
  const radius = 800, size = 2 * radius / step + 1
  const heights = new Float32Array(size * size)
  const shade = new Float32Array(size * size)
  for (let j = 0; j < size; j++) {
    const z = j * step - radius
    for (let i = 0; i < size; i++) {
      const x = i * step - radius
      const index = j * size + i
      const base = relief(x, z)
      const { ceiling, nearest, grade, shadow } = contour(x, z)
      const influence = saturate((36 - nearest) / 32)
      heights[index] = min(ceiling, base + max(0, grade - 4 - base) * influence * influence)
      shade[index] = 1 - shadow * 0.57
    }
    if (j % 28 === 0) yield
  }
  const ground = new T.PlaneGeometry(1600, 1600, size - 1, size - 1)
  ground.rotateX(-Math.PI / 2)
  const { position, uv } = ground.attributes
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const rgb = new T.Color(), snow = new T.Color(0xd9ebff), grass = new T.Color(0x659544)
  for (let i = 0; i < position.count; i++) {
    const h = heights[i]
    position.setY(i, h)
    const x = position.getX(i), z = position.getZ(i)
    uv.setXY(i, (x + h * 0.52) / 25, (z + h * 0.81) / 25)
    const slope = hypot(heights[i + 1] - heights[i - 1], heights[i + size] - heights[i - size]) / step / 2 || 0
    const cover = saturate((h - 117 + 8 * sin(x * 0.21) + 7 * cos(z * 0.24)) / 38 - slope * 0.26)
    rgb.set(0x909094).lerp(grass, saturate(1.38 - slope * 1.6)).lerp(snow, cover)
    rgb.multiplyScalar(shade[i] * (1.48 + 0.17 * sin(x * 0.15 + z * 0.084) + cover * 0.84))
    color.setXYZ(i, rgb.r, rgb.g, rgb.b)
  }
  ground.setAttribute('color', color)
  ground.computeVertexNormals()
  const mesh = new T.Mesh(ground, rock)
  mesh.name = 'Spire · north face'
  mesh.receiveShadow = true
  group.add(mesh)
  // Interpolate the actual grid triangles, including the diagonal split,
  // so roots and foundations never hover above a sloping hillside.
  return (x, z) => {
    const u = (x + radius) / step, v = (z + radius) / step
    const k = floor(u) + size * floor(v), a = u % 1, b = v % 1
    return heights[k + 1] * min(a, 1 - b) + heights[k + size] * min(1 - a, b) +
      (a + b < 1 ? heights[k] * (1 - a - b) : heights[k + size + 1] * (a + b - 1))
  }
}

// A needled spruce silhouette has alternating whorls and an open lower
// crown. Two intersecting cards per tree give depth from either approach.
function spruce() {
  const random = generator(154)
  return texture(256, 512, c => {
    c.fillStyle = '#514439'
    c.fillRect(124, 128, 8, 384)
    c.lineCap = 'round'
    for (let i = 0; i < 176; i++) {
      const level = i / 176, y = 426 - 416 * level
      const width = (1 - level) ** 0.75 * (42 + random() * 76) * (i % 2 ? 1 : -1)
      const sag = 0.33 * abs(width) - 5
      c.strokeStyle = ['#164032', '#275840', '#1b493a', '#427456', '#548566'][i % 5]
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(128, y)
      c.lineTo(128 + width, y + sag)
      c.stroke()
      c.beginPath()
      c.lineWidth = 1.9
      for (let j = 0; j < 85; j++) {
        const f = random()
        const x = 128 + width * f, py = y + sag * f
        c.moveTo(x, py)
        c.lineTo(x + Math.sign(width) * random() * 12, py + (random() - 0.4) * (9 + 27 * (1 - level)))
      }
      c.stroke()
    }
  })
}

function* woodland(group, ground, contour, software) {
  const random = generator(874)
  const trees = new Map()
  for (let i = 0; i < (software ? 6100 : 16300); i++) {
    const x = (random() - 0.5) * 1190, z = (random() - 0.5) * 978
    const y = ground(x, z)
    if (y > 112 || y < 3 || abs(ground(x + 2, z) - y) > 2.8 || contour(x, z).nearest < 7) continue
    const h = 6 + 16 * random()
    const key = floor(x / 183) + 32 * floor(z / 183)
    if (!trees.has(key)) trees.set(key, [])
    trees.get(key).push({ x, y, z, h })
    if (i % 512 === 0) yield
  }
  const wood = new T.MeshLambertMaterial({ map: spruce(), side: T.DoubleSide, alphaTest: 0.4 })
  const plane = new T.PlaneGeometry()
  const instance = new T.Object3D(), rgb = new T.Color()
  for (const grove of trees.values()) {
    const forest = new T.InstancedMesh(plane, wood, grove.length * 2)
    forest.name = 'Spire · subalpine firs'
    forest.receiveShadow = true
    let n = 0
    for (const { x, y, z, h } of grove) {
      instance.position.set(x, y - 0.56 + h / 2, z)
      instance.scale.set(h * 0.5, h, 1)
      instance.rotation.y = random() * Math.PI
      rgb.setHSL(0.21, 0.45, 0.63 + 0.37 * random())
      for (let side = 0; side < 2; side++) {
        instance.rotation.y += Math.PI / 2
        instance.updateMatrix()
        forest.setMatrixAt(n, instance.matrix)
        forest.setColorAt(n++, rgb)
      }
    }
    group.add(forest)
  }
}

// The upper section is cable stayed, leaving both lower roads entirely
// clear. A pair of tapered girders supports each of the curved approaches.
function viaduct(group, track, ground) {
  const members = []
  const up = new T.Vector3(0, 1, 0), dir = new T.Vector3()
  const steel = 0x315560, enamel = 0xcd4930, concrete = 0xbab9aa
  function beam(a, b, width, depth, color) {
    const part = new T.Object3D()
    part.position.lerpVectors(a, b, 0.5)
    dir.subVectors(b, a)
    part.scale.set(width, dir.length(), depth)
    part.quaternion.setFromUnitVectors(up, dir.normalize())
    part.updateMatrix()
    members.push([part.matrix, color])
  }
  function at(s, x, dy, route = 0) {
    const p = track.sample(s, x, route)
    return new T.Vector3(p.x, p.y + dy, p.z)
  }
  function support(s, route, offset) {
    const a = at(s, -offset, -1.35, route), b = at(s, offset, -1.35, route)
    beam(a, b, 1.4, 2.5, steel)
    for (const point of [a, b]) {
      const foot = point.clone()
      foot.y = ground(foot.x, foot.z) - 4
      if (foot.y >= point.y) continue
      beam(foot, point, 1.7, 2.25, concrete)
      beam(point.clone().addScaledVector(up, -1.5), point, 2.3, 2.8, steel)
    }
  }
  for (let s = 0; s < track.length; s += 29) {
    if (s >= 1850 && s <= 2240) continue
    support(s, 0, track.branch(s) ? 1.55 : 5.7)
  }
  for (const cut of track.cuts) {
    for (let s = cut.start + 25; s < cut.end; s += 33) support(s, cut.route, 1.65)
  }
  for (const s of [2000, 2198]) {
    support(s, 0, 8)
    for (const side of [-1, 1]) {
      beam(at(s, side * 8, -2), at(s, side * 11.6, 0), 3, 3, steel)
      beam(at(s, side * 11.6, -1), at(s, side * 7, 59), 2.15, 3, enamel)
      for (const sign of [-1, 1]) {
        for (let k = 1; k <= 8; k++) {
          const anchor = s + sign * k * 11
          beam(at(s, side * (7 + 0.24 * (8 - k)), 30 + k * 3.3), at(anchor, side * 10.2, -1), 0.23, 0.23, 0xffead1)
          beam(at(anchor, side * 8.4, -1), at(anchor, side * 10.4, -1), 1.2, 1.4, steel)
        }
      }
    }
    for (const y of [17, 53, 57]) {
      const w = 11.6 - (y + 1) * 4.6 / 60
      for (const dy of [-1.35, 1.35]) beam(at(s, -w, y + dy), at(s, w, y + dy), 0.42, 1.8, enamel)
      for (let j = 0; j < 8; j++) {
        const x = w * (j / 4 - 1), dy = j % 2 ? 1.35 : -1.35
        beam(at(s, x, y - dy), at(s, x + w / 4, y + dy), 0.38, 0.88, 0x842c21)
      }
      for (const side of [-1, 1]) beam(at(s, side * w, y - 1.62), at(s, side * w, y + 1.62), 2.38, 3.18, 0x992a1b)
    }
  }
  for (let s = 1840; s < 2240; s += 8)
    for (const side of [-1, 1]) {
      beam(at(s, side * 7, -2.1), at(s + 8, side * 7, -2.1), 1.7, 2.3, steel)
      beam(at(s, side * 9, -1.1), at(s + 8, side * 9, -1.1), 1, 1, enamel)
    }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ roughness: 0.66, metalness: 0.19 }), members.length)
  mesh.name = 'Spire · high crossing'
  mesh.castShadow = mesh.receiveShadow = true
  members.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  group.add(mesh)
}

export function addSpire(group, track, software) {
  return finishBuild(addSpireSteps(group, track, software))
}

export function* addSpireSteps(group, track, software) {
  const loader = courseTextures(group)
  function map(file, colour = true) {
    const tex = loader.load('/lido/' + file + '.webp')
    if (colour) tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    return tex
  }
  const rock = new T.MeshStandardMaterial({
    map: map('stone01'),
    normalMap: software ? null : map('relief01', false),
    vertexColors: true,
    roughness: 0.95
  })
  const contour = contours(track)
  yield
  const ground = yield* massif(group, rock, contour, software)
  yield
  viaduct(group, track, ground)
  yield
  yield* woodland(group, ground, contour, software)
}
