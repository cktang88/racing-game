import * as T from 'three'
import { textureSteps } from './textures.js'
import { JUMP } from '../shared/surfaces.js'

// Keep whole panels of four arrows on each strip. The same repeat count
// drives the road UVs and the placement of the pale moving highlights.
const boostPanel = 8
export function boostRepeats(length) {
  return Math.max(1, Math.round(length / boostPanel))
}

// Shared by the paint and its moving highlight, in metres from the foot.
// Fewer, taller folds distinguish takeoff from boost even without colour.
function folds(jump, length, draw) {
  if (jump) {
    for (let i = 0; i < 3; i++) draw(1.34 + i * 3.35, 1.66, 1.09)
    return
  }
  const repeats = boostRepeats(length)
  const scale = length / (repeats * boostPanel)
  for (let panel = 0; panel < repeats; panel++) {
    for (let i = 0; i < 4; i++) draw((panel * boostPanel + 0.4 + i * 1.81) * scale, 0.93 * scale, 0.77 * scale)
  }
}

function border(c, w, h, stone, jump) {
  const dark = stone ? '#242329' : '#351d11'
  const rim = stone ? '#f4deaf' : jump ? '#eda739' : '#229789'
  c.fillStyle = dark
  c.fillRect(0, 0, w, h)
  for (const side of [-1, 1]) {
    const x = side < 0 ? 0 : w
    c.fillStyle = rim
    c.fillRect(x - side * 9, 0, -side * 16, h)
    c.fillStyle = '#f5ddb0'
    c.fillRect(x - side * 27, 0, -side * 3, h)
    for (let y = 0; y < h; y += 48) {
      c.fillStyle = stone ? '#722917' : '#f2cb92'
      c.beginPath()
      c.moveTo(x - side * 17, y + 7)
      c.lineTo(x - side * 25, y + 24)
      c.lineTo(x - side * 17, y + 41)
      c.lineTo(x - side * 9, y + 24)
      c.fill()
      c.fillStyle = dark
      c.fillRect(x - side * 15, y + 20, -side * 4, 8)
    }
  }
  c.fillStyle = stone ? '#6c6253' : '#80502f'
  c.fillRect(32, 0, w - 64, h)
}

function arrows(c, w, h, jump) {
  const length = jump ? JUMP.run : boostPanel
  const scale = h / length
  folds(jump, length, (start, fold, height) => {
    const band = (offset, thickness, edge, colour) => {
      const y = h - (start + offset) * scale
      const z = y - fold * scale
      const d = scale * thickness
      c.fillStyle = colour
      c.beginPath()
      c.moveTo(edge, y)
      c.lineTo(w / 2, z)
      c.lineTo(w - edge, y)
      c.lineTo(w - edge, y - d)
      c.lineTo(w / 2, z - d)
      c.lineTo(edge, y - d)
      c.fill()
    }
    band(-0.19, height + 0.39, 31, jump ? '#3d1e12' : '#122d30')
    band(-0.09, height + 0.18, 34, jump ? '#cf650d' : '#007478')
    band(0, height, 36, jump ? '#ffb825' : '#13eee9')
    band(height * 0.76, height * 0.24, 36, jump ? '#ffed9d' : '#adfff2')
  })
}

// Pompeian thresholds use a border of light and dark stones. Run the
// uneven mortar between each chip through both the field and the folds.
function* tesserae(c, w, h, random) {
  for (let y = 0; y < h; y += 8) {
    if (y % 64 === 0) yield
    c.fillStyle = '#2c17124c'
    c.fillRect(0, y, w, 0.91)
    for (let x = 0; x < w; x += 8) {
      c.fillStyle = '#24191562'
      c.fillRect(x + random() * 1.69, y, 0.9, 8)
      c.fillStyle = random() < 0.52 ? '#2419152b' : '#ffefcd22'
      c.fillRect(x + 1, y + 1, 7, 7)
    }
  }
}

// Stagger the joints on the two wheel paths. Cut grain, splits, end grain
// and the dark seams through the pigment so it feels worn into the boards.
function* planking(c, w, h, random) {
  for (let x = 0; x < w; x += 32) {
    yield
    c.fillStyle = random() < 0.52 ? '#240e021d' : '#fbc2771a'
    c.fillRect(x, 0, 32, h)
    for (let i = 0; i < 195; i++) {
      c.fillStyle = random() < 0.56 ? '#200b042b' : '#fff4ca22'
      c.fillRect(x + 31 * random(), h * random(), 0.39 + random() * 1.31, 1 + random() ** 3 * 95)
    }
    const split = Math.floor(142 + 484 * random())
    c.fillStyle = '#271507d5'
    c.fillRect(x, 0, 2.45, h)
    c.fillRect(x, split, 32, 3.1)
    c.fillRect(x + 16, split - 6, 0.85, random() * 66)
    c.fillStyle = '#ffdaa568'
    c.fillRect(x + 2.58, 0, 1.42, h)
    c.fillRect(x + 1, split + 3.2, 31, 1.8)
    for (const y of [9, split - 8, split + 10, h - 10]) {
      c.fillStyle = '#402113c4'
      c.beginPath()
      c.arc(x + 15.6, y, 2.5, 0, Math.PI * 2)
      c.fill()
    }
  }
}

export function* paintedFloor(jump, roman, light) {
  const stone = !jump && roman
  const name = jump ? 'Ochre launch planks' : stone ? 'Tessellated boost' : 'Painted boost planks'
  const map = yield* textureSteps(
    320,
    768,
    function* (c, w, h) {
      let seed = 11739
      const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
      border(c, w, h, stone, jump)
      arrows(c, w, h, jump)
      if (stone) yield* tesserae(c, w, h, random)
      else yield* planking(c, w, h, random)
      for (let i = 0; i < 2600; i++) {
        if (!(i % 512)) yield
        c.fillStyle = i % 4 ? '#38130655' : '#fbe8bc47'
        c.fillRect(random() * w, random() * h, 0.6 + random() * 2.3, 1 + random() ** 3 * (stone ? 4 : 15))
      }
    },
    name
  )
  const options = { map, name }
  return light
    ? new T.MeshLambertMaterial(options)
    : new T.MeshStandardMaterial({ ...options, roughness: 0.92 })
}

// Cross-braced timber trestle. The leading sill starts at road height.
// Three turns of cord cinch each post to the upper beam.
function trestle({ point, slope, rise, width, length }, wood) {
  for (const side of [-1, 1]) {
    const outer = side * width
    const wall = (z, t, x) => point(outer + side * x, z, (0.033 + (rise * z) / length) * t)
    const cap = (z, x, y) => slope(outer - side * x, z, 0.033 + y * Math.min(1, z / 1.6))
    for (let i = 0; i < 8; i++) {
      const a = (length * i) / 8
      const b = (length * (i + 1)) / 8
      const frame = (u, v, x, s, t, col) =>
        wood.quad(wall(u, s, x), wall(v, s, x), wall(v, t, x), wall(u, t, x), col)
      frame(a, b, 0, 0, 1, i % 2 ? 0x593621 : 0x69432d)
      const [lo, hi] = i % 2 ? [0.1, 0.9] : [0.9, 0.1]
      wood.quad(
        wall(a, lo, 0.018),
        wall(a + 0.21, lo, 0.018),
        wall(b, hi, 0.018),
        wall(b - 0.21, hi, 0.018),
        0xb58351
      )
      frame(b - 0.27, b - 0.06, 0.026, 0, 1, 0x97633e)
      const timber = (x, y, u, v, col) =>
        wood.quad(cap(a, x, y), cap(b, x, y), cap(b, u, v), cap(a, u, v), col)
      timber(0.145, 0, 0.12, 0.092, 0x653619)
      timber(0.12, 0.092, 0, 0.102, 0xba7a3e)
      timber(0, 0.102, 0, 0, 0x865331)
      for (let j = 0; j < 3; j++) {
        const z = b - 0.24 + j * 0.056
        wood.quad(
          cap(z, 0.126, 0.101),
          cap(z + 0.038, 0.126, 0.101),
          cap(z + 0.038, 0, 0.112),
          cap(z, 0, 0.112),
          0xe5cd96
        )
        wood.quad(
          cap(z, 0, 0.112),
          cap(z + 0.038, 0, 0.112),
          wall(z + 0.038, 0.81, 0.031),
          wall(z, 0.81, 0.031),
          0xc6a875
        )
      }
    }
  }
  const bearing = (x, row) => point(x, length, (row / 5) * (rise + 0.033))
  for (let i = 0; i < 5; i++) {
    wood.quad(
      bearing(-width, i),
      bearing(width, i),
      bearing(width, i + 1),
      bearing(-width, i + 1),
      i % 2 ? 0x875331 : 0x704226
    )
  }
}

// Keep the symbols at their usual width on the full-span aqueduct leap.
// A sliver of pale pigment catches the same sweep as the approach marks.
export function paintedLaunch(spec, jump, lanes, wood, light) {
  if (jump) trestle(spec, wood)
  const half = spec.width / lanes
  // Flat pads foreshorten more than pitched ramps at race speed.
  const accent = jump ? 0.61 : 0.42
  for (let lane = 0; lane < lanes; lane++) {
    const center = (2 * lane + 1) * half - spec.width
    folds(jump, spec.length, (start, fold, height) => {
      for (const sign of [-1, 1]) {
        const edge = (u, t) =>
          spec.slope(center + sign * u * half * 0.765, start + (1 - u) * fold + height * t, 0.047)
        light.quad(
          edge(0, accent),
          edge(1, accent),
          edge(1, 0.84),
          edge(0, 0.84),
          jump ? 0xffda6b : 0x46f2ea,
          (start + fold / 2) / spec.length,
          0.125
        )
      }
    })
  }
}
