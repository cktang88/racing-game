import * as T from 'three'
import { CUT_WIDTH } from '../shared/track.js'

const { cos, sin, exp } = Math
const saturate = t => Math.min(1, Math.max(0, t))
const strips = 12,
  capacity = 32,
  texWidth = 192,
  texHeight = 256
const width = 5.38,
  length = 9.05

// Colour comes from a thin film of varying thickness over a dark surface.
// The denser streaks curl around the lobes and collect in a silver meniscus.
function* paint() {
  const w = texWidth,
    h = texHeight
  const pixels = new Uint8Array(w * h * 4)
  const drops = [
    [-0.86, -0.57, 0.063],
    [-0.78, -0.66, 0.031],
    [0.85, 0.59, 0.076],
    [0.71, -0.83, 0.047],
    [0.73, -0.73, 0.064],
    [-0.88, 0.62, 0.046],
    [-0.64, 0.75, 0.085],
    [0.55, 0.83, 0.026],
    [-0.39, -0.91, 0.038]
  ]
  for (let j = 0; j < h; j++) {
    if (j % 12 === 0) yield
    const y = (2 * (j + 0.5)) / h - 1
    for (let i = 0; i < w; i++) {
      const x = (2 * (i + 0.5)) / w - 1
      const a = Math.atan2(y, x)
      const bend = sin(y * 8 + x * 3) * 0.5 + sin(8 * x - y * 4 + 0.41 * sin(17 * y)) * 0.24
      const wobble =
        sin(5 * a + 1) * 0.048 + sin(9 * a - 2) * 0.026 + sin(15 * a) * 0.019 + sin(23 * a - 2) * 0.01
      let edge = 0.862 + wobble - Math.sqrt(Math.max(0, x * x + y * y + 0.066 * bend))
      if (edge < 0.075)
        for (const drop of drops) {
          const u = x - drop[0],
            v = 1.53 * (y - drop[1])
          if (Math.abs(u) < 0.15 && Math.abs(v) < 0.15)
            edge = Math.max(edge, drop[2] - Math.sqrt(u * u + v * v))
        }
      if (edge < -0.008) continue
      const ripple = sin(2 * y - 3 * x + 0.7 * bend)
      const curl = sin(27 * x + 9 * y + 6 * ripple) + sin(14 * y - 15 * x + 4 * bend)
      const phase = (x * x + 0.6 * y * y + 0.38 * bend + 0.23 * ripple + 0.029 * curl) * 12
      const sheen = sin(phase * 0.39 + 1.9) ** 4
      const rainbow = 0.26 + 0.55 * sheen + 0.28 * sin(7 * y + 2 * bend + 1) ** 8
      const rim = exp(-32 * Math.max(edge, 0))
      const gloss =
        (exp(-3000 * (edge - 0.011) ** 2) * 0.95 + sin(phase * 0.61 + 0.6) ** 92 * 0.36) *
        (0.45 + 0.55 * sin(3 * a + 3) ** 2)
      const p = (j * w + i) * 4
      pixels[p] = Math.min(255, 16 + rainbow * (37 + 36 * cos(phase)) + rim * 88 + gloss * 143)
      pixels[p + 1] = Math.min(255, 11 + rainbow * (33 + 31 * cos(phase + 2.1)) + rim * 65 + gloss * 151)
      pixels[p + 2] = Math.min(255, 34 + rainbow * (72 + 51 * cos(phase - 2.1)) + rim * 144 + gloss * 155)
      pixels[p + 3] = Math.round(250 * saturate(0.5 + edge * 78))
    }
  }
  return pixels
}
let filmPixels
function* film() {
  filmPixels ??= yield* paint()
  const map = new T.DataTexture(filmPixels, texWidth, texHeight)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = map.needsUpdate = true
  map.anisotropy = 4
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  return map
}

// A slick is stationary. Resample its two outer edges only when the
// projectile occupying that slot changes. Clip the film to the active deck.
export function* oilPatchSteps(group, track) {
  const geometry = new T.BufferGeometry()
  const perPatch = (strips + 1) * 2
  const position = new T.BufferAttribute(new Float32Array(capacity * perPatch * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(capacity * perPatch * 2), 2)
  const rgba = new T.BufferAttribute(new Uint8Array(capacity * perPatch * 4).fill(255), 4, true)
  const index = []
  for (let i = 0; i < capacity; i++) {
    for (let j = 0; j < strips; j++) {
      const k = i * perPatch + j * 2
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  geometry.setIndex(index)
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', uv)
  geometry.setAttribute('color', rgba)
  const material = new T.MeshBasicMaterial({
    map: yield* film(),
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Iridescent oil'
  mesh.visible = mesh.frustumCulled = false
  group.add(mesh)
  let count = 0
  const ids = new Array(capacity)
  function begin() {
    count = 0
  }
  function draw(p, rate) {
    if (count >= capacity) return
    const slot = count++,
      first = slot * perPatch
    if (ids[slot] !== p.id) {
      ids[slot] = p.id
      for (let i = 0; i <= strips; i++) {
        const v = i / strips,
          s = p.s + ((v - 0.5) * length) / rate
        const a = track.sample(s, 0, p.route)
        // At a fork the whole spill may be outside the narrowing deck.
        // Collapse that end of the strip without inverting its triangles.
        const left = -(p.route ? CUT_WIDTH : track.edge(s, -1)) + 0.13
        const right = (p.route ? CUT_WIDTH : track.edge(s, 1)) - 0.13
        for (let side = -1; side <= 1; side += 2) {
          const dx = T.MathUtils.clamp(p.x + side * width * 0.5, left, right)
          const k = first + i * 2 + (side + 1) / 2
          position.setXYZ(k, a.x + cos(a.heading) * dx, a.y + 0.046, a.z + sin(a.heading) * dx)
          uv.setXY(k, 0.5 + (dx - p.x) / width, v)
        }
      }
      position.needsUpdate = uv.needsUpdate = true
    }
    const opacity = Math.round(255 * saturate(p.life / 0.23))
    if (rgba.array[first * 4 + 3] !== opacity) {
      for (let i = first; i < first + perPatch; i++) rgba.array[i * 4 + 3] = opacity
      rgba.needsUpdate = true
    }
  }
  function end() {
    mesh.visible = count > 0
    geometry.setDrawRange(0, count * strips * 6)
  }
  function dispose() {
    mesh.removeFromParent()
    material.map.dispose()
    material.dispose()
    geometry.dispose()
  }
  return { begin, draw, end, dispose }
}
