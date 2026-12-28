import * as T from 'three'

const { min, max, sin, cos, floor } = Math
const clamp = t => min(1, max(0, t))

// The film, its reflected buildings and the specular pass share one
// footprint. The contact zone occupies the deeper 5 × 18 m centre.
export const pool = { half: 2.76, span: 9.62, step: 0.51, orientation: s => (s % 3 ? -1 : 1) }

let seed
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function noise(side) {
  const values = new Float32Array(side * side)
  for (let i = 0; i < values.length; i++) values[i] = random()
  return (u, v) => {
    const x = u * side,
      y = v * side
    const i = floor(x),
      j = floor(y)
    const ax = x - i,
      ay = y - j
    const fx = ax * ax * (3 - 2 * ax),
      fy = ay * ay * (3 - 2 * ay)
    const p = i % side,
      q = (i + 1) % side,
      a = (j % side) * side,
      b = ((j + 1) % side) * side
    return (
      (1 - fy) * (values[p + a] * (1 - fx) + values[q + a] * fx) +
      fy * (values[p + b] * (1 - fx) + values[q + b] * fx)
    )
  }
}
function map(data, w, h) {
  const result = new T.DataTexture(data, w, h)
  result.wrapS = result.wrapT = T.RepeatWrapping
  result.magFilter = T.LinearFilter
  result.minFilter = T.LinearMipmapLinearFilter
  result.anisotropy = 4
  result.generateMipmaps = result.needsUpdate = true
  return result
}

// Low-frequency drainage and long tyre paths change the asphalt's gloss.
// Finer aggregate in the alpha channel breaks up the light reflected on top.
const side = 256
let roadPixels
function roadGrain() {
  seed = 82147
  const broad = noise(5),
    medium = noise(24),
    fine = noise(62)
  const pixels = new Uint8Array(side * side * 4)
  for (let x = 0; x < side; x++) {
    const u = x / side
    const centre = Math.abs(u - 0.5)
    for (let y = 0; y < side; y++) {
      const v = y / side,
        k = (x + side * y) * 4
      // Diagonal sampling avoids transverse bands on long straights.
      const m = broad(u + v, 1 + v - u),
        f = medium(u, v),
        g = fine(u, v)
      // At six metres per tile, the shallow wheel paths are 1.8 m apart.
      // Break their edges with grit so they never become lane markings.
      const line = Math.abs(centre - 0.15 + (m - 0.5) * 0.057)
      const rut = clamp(1 - line * 22) * (0.38 + f)
      // Individual flecks blend away in the distance. Group them into
      // irregular islands whose edges survive filtering at racing speed.
      const cover = 0.57 * m + 0.29 * f + 0.07 * g + 0.07 * random()
      const w = clamp((cover + 0.024 * rut - 0.431) * 4.8)
      const wet = w * w * (3 - 2 * w)
      const rough = 0.716 - 0.325 * wet - 0.076 * rut + 0.17 * (random() - 0.5)
      const sparkle = clamp((random() * 0.45 + m * 0.21 + f * 0.29 + g * 0.37 - 0.49) * 2.08)
      pixels[k] = pixels[k + 2] = 255
      pixels[k + 1] = 255 * clamp(rough)
      pixels[k + 3] =
        255 * clamp(0.016 + 0.52 * sparkle * sparkle + wet * (0.084 + 0.112 * g + 0.258 * sparkle ** 3))
    }
  }
  return pixels
}

export function wetGrain(reflection = false) {
  roadPixels ??= roadGrain()
  if (!reflection) {
    const tex = map(roadPixels, side, side)
    tex.repeat.set(3, 5)
    return tex
  }
  const data = roadPixels.slice()
  for (let i = 1; i < data.length; i += 4) data[i] = 255
  return map(data, side, side)
}

// The same veins of open water that catch a lamp catch nearby lettering.
// Both backends agree when sampling this coverage through the second UV.
export function asphaltMask() {
  roadPixels ??= roadGrain()
  const data = roadPixels.slice()
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = data[i + 3]
  const mask = map(data, side, side)
  mask.channel = 1
  return mask
}

// The water follows a broad depression with shallower banks and two tracks
// where tyres have broken the film. Its perimeter has three scales of detail.
const w = 192,
  h = 480
let puddlePixels
function paintWater() {
  seed = 5371
  const pool = new Uint8Array(w * h * 4),
    normal = new Uint8Array(w * h * 4)
  const drifts = noise(6),
    banks = noise(17),
    grit = noise(57)
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h
    const curve = 0.074 * sin(v * 14) + 0.047 * sin(v * 35)
    const z = Math.abs(2 * v - 1)
    const lane = 0.395 + 0.014 * cos(v * 13)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w,
        k = (x + y * w) * 4
      const dx = u * 2 - 1
      const r = Math.abs(dx + curve)
      const a = drifts(u, v * 2),
        b = banks(u, v * 2),
        g = grit(u, v * 2)
      const irregular = 0.43 * (a - 0.5) + 0.21 * (b - 0.5) + 0.12 * (g - 0.5) + 0.067 * (random() - 0.5)
      const track = clamp(1 - Math.abs(lane - Math.abs(dx)) * 12)
      const edge = min(0.891 - r - 0.217 * z ** 4, 0.966 - z - 0.089 * r * r) - 0.082 * track + irregular
      const depth = clamp((edge + 0.024) * 8.6)
      // A low silver lip at the transition into standing water is visible
      // from the preceding turn. The immersed tyre grooves cut through it.
      const rim = clamp(1 - Math.abs(edge - 0.029) * 12) * (0.67 + 0.66 * g) * (1 - 0.58 * track)
      const streak = track * (0.35 + 0.4 * grit(u, 0.22 * v) + 0.25 * random())
      const wave = grit(u * 0.42, v) - 0.5
      // Far-field reflection comes from the sky. Keep a little suspended
      // silt in the water and expose individual stones on shallow banks.
      const stones = clamp((0.43 - irregular - g) * 2.4) * clamp(1.3 - edge * 2.4)
      const tint = 1 + wave * 0.34 + streak * 1.17 + stones * 1.21
      pool[k] = 14 * tint + rim * 117
      pool[k + 1] = 17 * tint + rim * 129
      pool[k + 2] = 21 * tint + rim * 143
      const edgeFade = clamp(min(x, w - 1 - x, y, h - 1 - y) / 5)
      pool[k + 3] =
        255 * edgeFade * clamp((depth * 0.94 + rim * 0.69) * (1 - streak * 0.64) * (1 - stones * 0.64))
      const choppy = 1 + 1.4 * track + (1 - depth) + stones * 1.8
      normal[k] = 128 + (b - 0.5) * choppy * 8
      normal[k + 1] = 128 + choppy * (wave * 15 + 4 * (random() - 0.5))
      normal[k + 2] = normal[k + 3] = 255
    }
  }
  return { pool, normal }
}

export function standingWater() {
  puddlePixels ??= paintWater()
  const water = map(puddlePixels.pool, w, h)
  const normal = map(puddlePixels.normal, w, h)
  return new T.MeshStandardMaterial({
    map: water,
    emissiveMap: water,
    emissive: 0x3b4147,
    normalMap: normal,
    normalScale: new T.Vector2(0.55, 0.76),
    roughness: 0.081,
    metalness: 0.052,
    envMapIntensity: 1.54,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    name: 'Standing water'
  })
}

// An independent channel lets the reflection retain the facade UVs while
// cropping its footprint to the same shoreline as the transparent film.
export function shoreline() {
  puddlePixels ??= paintWater()
  const alpha = new Uint8Array(w * h * 4)
  for (let i = 0; i < alpha.length; i += 4) {
    // WebGL reads green. The WebGPU material node takes the first
    // component of the sampled vector when converting it to opacity.
    const coverage = puddlePixels.pool[i + 3]
    alpha[i] = alpha[i + 1] = alpha[i + 2] = alpha[i + 3] = coverage
  }
  const mask = map(alpha, w, h)
  mask.channel = 1
  mask.wrapS = mask.wrapT = T.ClampToEdgeWrapping
  return mask
}
