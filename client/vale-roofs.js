import { MID } from './lido-batch.js'

const oak = 0x613b28
const ridge = 0xb45a38

// The gable looks along local +Z. The roof crosses the wall plate at
// 'eave' and keeps the same pitch out to the drip edge. A hipped end
// runs back to the shortened ridge instead of leaving a triangular hole.
export function tileRoof(b, f, half, depth, eave, rise, tiles, hip = 0, over = 0.39) {
  const width = half + over
  const end = depth + 0.39
  const high = eave + rise
  const low = eave - (over * rise) / half
  const run = end - hip
  const slope = Math.hypot(width, high - low) / 3.6
  const apex = z => f(0, high, z)
  for (const s of [-1, 1]) {
    const x = s * width
    const edge = z => f(x, low, z)
    b.face(
      [edge(-end), edge(end), apex(run), apex(-run)],
      tiles,
      'roof',
      [0, 0, end / 1.8, 0, (end + run) / 3.6, slope, hip / 3.6, slope],
      0.72
    )
    const fascia = (u, h, z) => f(s * u, low + h, z)
    b.face(
      [fascia(width, -0.18, -end), fascia(width, -0.18, end), edge(end), edge(-end)],
      oak,
      'bark',
      null,
      0.47,
      0.84
    )
    b.face(
      [
        fascia(width, -0.18, -end),
        fascia(width, -0.18, end),
        fascia(half, -0.18, end),
        fascia(half, -0.18, -end)
      ],
      oak,
      'bark',
      null,
      0.37,
      0.16
    )
    if (hip) {
      const z = s * end
      const peak = apex(s * run)
      const corners = [f(-width, low, z), f(width, low, z)]
      b.face(
        [...corners, peak],
        tiles,
        'roof',
        [0, 0, width / 1.8, 0, width / 3.6, Math.hypot(hip, high - low) / 3.6],
        0.74
      )
      for (const corner of corners) b.beam(corner, peak, 0.098, 0.083, ridge, 5)
      b.face(
        [f(-width, low - 0.18, z), f(width, low - 0.18, z), corners[1], corners[0]],
        oak,
        'bark',
        null,
        0.44,
        0.86
      )
      continue
    }
    for (const sign of [-1, 1]) {
      const z = sign * end
      const lip = (u, y) => f(s * u, y - 0.21, z)
      b.face([lip(width, low), lip(0, high), apex(z), edge(z)], oak, 'bark', null, 0.49, 0.93)
      b.face(
        [lip(width, low), lip(0, high), f(0, high - 0.21, sign * depth), f(x, low - 0.21, sign * depth)],
        oak,
        'bark',
        null,
        0.36,
        0.21
      )
    }
  }
  b.beam(apex(-run), apex(run), 0.113, 0.113, ridge, 6)
}

// On a tiled slope each cheek stops at the roof plane. Follow that
// intersection all the way to the little ridge to keep both valleys tight.
export function dormer(b, f, x, y, z, pitch, width, tiles, wash) {
  const p = (u, h, d = 0) => f(x + u, y + h, z + d)
  const beam = 1.09
  const high = beam + width * 0.79
  const peak = p(0, high, 0.2)
  const valley = p(0, high, -high / pitch)
  for (const s of [-1, 1]) {
    const u = s * width
    b.face([p(u, 0), p(u, beam), p(u, beam, -beam / pitch)], wash, 'walls', null, 0.51, 0.28)
    const edge = p(u, beam, 0.2)
    b.face([edge, p(u, beam, -beam / pitch), valley, peak], tiles, 'roof', [
      0,
      0,
      (0.2 + beam / pitch) / 3,
      0,
      (0.2 + high / pitch) / 3,
      width / 2.4,
      0,
      width / 2.4
    ])
    b.beam(edge, peak, 0.085, 0.087, oak, 4)
  }
  b.face(
    [p(-width, 0), p(width, 0), p(width, beam), p(0, high), p(-width, beam)],
    wash,
    'walls',
    null,
    0.55,
    0.94
  )
  const r = width * 0.61
  b.face([p(-r, 0.14, 0.02), p(r, 0.14, 0.02), p(r, 1, 0.02), p(-r, 1, 0.02)], 0x24191a)
  for (const u of [-r, 0, r]) b.beam(p(u, 0.13, 0.07), p(u, 1, 0.07), 0.059, 0.059, oak, 4, 'trim', MID)
  b.beam(p(-width, 0.11, 0.08), p(width, 0.11, 0.08), 0.09, 0.09, oak, 4)
}
