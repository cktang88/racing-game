import { NEAR, randomSource, tau } from './lido-batch.js'
import { sandProfile } from './lido-cove.js'

const { sin, cos } = Math
const cobbles = [0x8f877c, 0xbd915c, 0x8a7056, 0xcab896, 0xd8cbb4, 0x968072]
const wrack = [0x574033, 0x96703e, 0x876341, 0x5a4728, 0x8a7446]

// Use coordinates relative to the latest high-water line so wrack
// bends around the coves. On the dry berm the same function follows
// the slope down from the fence instead.
function patch(track, s, d, bottom) {
  return (t, u, h) => {
    const p = sandProfile(track, s + t)
    return p.point(bottom ? p.shore - d + u : d + u, h)
  }
}

function pebble(b, at, r, random) {
  const paint = cobbles[Math.floor(random() * cobbles.length)]
  const start = random() * tau
  const edge = Array.from({ length: 5 }, (_, k) => {
    const a = start + (k * tau) / 5
    return at(r * 1.16 * cos(a), r * 0.74 * sin(a), -0.027)
  })
  const top = at(0.11 * r, 0, 0.014 + r * (0.16 + 0.36 * random()))
  for (let i = 0; i < 5; i++) b.face([edge[i], edge[(i + 1) % 5], top], paint, 'trim', null, 0.56, 0.96, NEAR)
}

// A water-polished limb pokes through the wrack. Follow the beach
// gradient at each fork, leaving one end half buried in the sand.
function driftwood(b, at, scale, random) {
  const bend = 0.48 - random()
  const p = (u, w, y) => at(scale * u, scale * (w + bend * u), scale * y)
  const a = p(-0.8, 0, -0.021),
    c = p(-0.03, 0.04, 0.039),
    d = p(0.35, 0, 0.072)
  const bark = (p, q, r, t, shade = 0xffe1bb) => b.beam(p, q, r * scale, t * scale, shade, 5, 'bark', NEAR)
  bark(a, p(0.02, 0.04, 0.04), 0.048, 0.081)
  bark(c, p(0.4, 0, 0.077), 0.083, 0.058)
  bark(d, p(0.81, -0.09, 0.017), 0.062, 0.024, 0xfff8ee)
  bark(d, p(0.54, -0.18, 0.19), 0.037, 0.005)
  bark(c, p(0.12, 0.29, 0.056), 0.044, 0.011, 0xf7d5a8)
  // Contact runs along the curved shaft.
  b.sheet(
    [-0.92, 0, 0.92].map(t =>
      [-0.16, 0.16].map(k => [...p(t, k, 0.024), 0.75 + t * 0.26, k < 0 ? 0.01 : 0.49, 0.6])
    ),
    0xffffff,
    'ground',
    NEAR
  )
}

export function* strandSteps(b, track, compact) {
  const random = randomSource(12493)
  const length = compact ? 9 : 17
  for (let s = 732; s < 853; s += 0.9 + random() ** 2 * 4.8) {
    yield
    const line = 4.72 + 0.31 * cos(0.31 * s) + 0.34 * sin(0.89 * s)
    for (let i = 0; i < length; i++) {
      const scatter = random() ** 2
      const point = patch(track, s + (random() - 0.5) * 4.2, line + scatter * (random() - 0.31) * 1.84, true)
      const size = (0.058 + 0.136 * random()) * (1 - 0.59 * scatter)
      if (random() < 0.16) {
        pebble(b, point, size, random)
        continue
      }
      const a = tau * random(),
        x = cos(a) * size,
        z = 0.62 * sin(a) * size
      const dot = (t, u, h) => point(x * t - z * u, z * t + x * u, h)
      const shade = wrack[Math.floor(random() * wrack.length)]
      b.face(
        [dot(-1, 0, -0.004), dot(-0.41, -0.29, 0.016), dot(1, -0.04, 0.019), dot(0.31, 0.19, 0.037)],
        shade,
        'trim',
        null,
        0.66,
        1,
        NEAR
      )
    }
    if (random() < 0.24) driftwood(b, patch(track, s, line + 1.39, true), 0.64 + random(), random)
  }
  const scatter = randomSource(1354)
  for (let s = 727; s < 856; s += 2.3 + 7 * scatter()) {
    yield
    const d = 10.1 + scatter() * 3
    for (let i = 0; i < (compact ? 4 : 8); i++) {
      const point = patch(track, s + (scatter() - 0.5) * 3.1, d + scatter() * 1.72, false)
      pebble(b, point, 0.036 + 0.19 * scatter() ** 2, scatter)
    }
    if (scatter() < 0.29) driftwood(b, patch(track, s + 0.69, d, false), 0.69 + scatter() * 0.58, scatter)
  }
}
