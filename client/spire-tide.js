import { MathUtils } from 'three'

const { hypot, sin, cos, min, max } = Math
const { smoothstep } = MathUtils

// Run a strip from just above the contact point, down the dark rock, over
// the rolling white water and out into the sea. The lee side lies behind
// the stack in the prevailing (0.96, 0.28) swell.
function strip(sheet, samples) {
  const rows = [[], [], [], [], []]
  for (const { x, z, dx, dz, lip, u, span, ox = x, oz = z } of samples) {
    const exposed = smoothstep(-dx * 0.96 - dz * 0.28, -0.82, 0.77)
    const reach = span * (0.57 + 0.55 * exposed)
    const drift = 0.061 * sin(x * 1.04 + z * 0.35) + 0.028 * cos(z * 2.12 - x * 0.71)
    const top = min(1, (0.84 + 1.47 * exposed) / max(0.03, lip[1]))
    const px = x + top * (lip[0] - x) + 0.11 * dx
    const pz = z + top * (lip[2] - z) + 0.11 * dz
    const height = top * lip[1] + 0.08
    const rx = dx * reach,
      rz = dz * reach
    rows[0].push([px, height, pz, u, 0.15, 0.47, 0.54, 0.65, 0])
    rows[1].push([x + 0.18 * dx, 0.091, z + 0.18 * dz, u, 0.24, 0.38, 0.47, 0.52, 0.9])
    const white = 0.46 + 0.82 * exposed
    rows[2].push([x + rx * 0.21, 0.27, z + rz * 0.21, u, 0.52 + drift, white, white, white, 0.42 + 0.55 * exposed])
    rows[3].push([ox + rx * 0.54, 0.12, oz + rz * 0.54, u, 0.66 + drift, 0.92, 0.84, 0.78, 0.31 + 0.32 * exposed])
    rows[4].push([ox + rx, 0.048, oz + rz, u, 0.965, 0.74, 0.63, 0.58, 0])
  }
  sheet.strip(rows)
}

export function stackWash(sheet, rock, x, z, h) {
  const samples = rock[0].map(([px, , pz, u], i) => {
    const radius = hypot(px - x, pz - z)
    const span = min(1.9 + 0.66 * radius, 4.8 + min(8, h * 0.074) + 0.75 * cos(px * 0.67 + pz * 0.41))
    return { x: px, z: pz, dx: (px - x) / radius, dz: (pz - z) / radius, u, lip: rock[1][i], span }
  })
  strip(sheet, samples)
}

// Break up the square edges of the height grid with low jointed shelves.
// The landward edge is buried in the actual cliff and the seaward edge
// becomes the contact line for the surf, including across cell joins.
function shelf(rows, p, ox, oz, s, ground) {
  const { x, z, dx, dz } = p
  const cut = (ox - x) * dx + (oz - z) * dz
  const fault = sin(s * 0.58 + 0.92 * sin(s * 0.13))
  const chip = cos(s * 2.17 + 1.26 * cos(s * 0.9))
  const reach = max(0.36, cut + 2.25 + 0.87 * fault + 0.54 * chip)
  const h = 0.73 + 0.19 * reach + 0.42 * fault + 0.29 * chip
  function point(row, d, y, tone) {
    const q = [
      x + dx * d, max(0, y), z + dz * d, s / 8.6, (y + d * 0.73) / 8.6,
      tone * 0.74, tone * 0.78, tone * 0.83
    ]
    rows[row].push(q)
    return q
  }
  point(0, -3.1, ground(x - dx * 3.1, z - dz * 3.1) - 0.24, 0.21)
  point(1, -0.76 + 0.34 * chip, h * (1.06 + 0.35 * fault), 0.41 + 0.13 * chip)
  point(2, reach * 0.65, h * 0.93, 0.29 + 0.09 * fault)
  const lip = point(3, reach * 0.92, h * 0.71, 0.131)
  const edge = point(4, reach, 0.014, 0.059)
  return { x: edge[0], z: edge[2], lip }
}

export function rockyShore(sheet, track, ground, stone) {
  const cache = new Map()
  function edge(s) {
    if (cache.has(s)) return cache.get(s)
    let toe = 17
    while (toe < 85) {
      const p = track.sample(s, toe)
      if (ground(p.x, p.z) <= 0.01) break
      toe++
    }
    // Resolve the last metre of the triangulated shelf, including at
    // joins between visibility cells. Keep that exact inner contact.
    for (let width = 0.5; width > 0.02; width *= 0.5) {
      const p = track.sample(s, toe - width)
      if (ground(p.x, p.z) <= 0.01) toe -= width
    }
    const { x, z, heading } = track.sample(s, toe)
    const dx = cos(heading),
      dz = sin(heading)
    const sample = { x, z, dx, dz, u: s / 17 }
    cache.set(s, sample)
    return sample
  }
  return start => {
    const samples = []
    const ledges = [[], [], [], [], []]
    for (let i = 0; i <= 16; i++) {
      const s = start + i * 2
      const p = edge(s)
      // The outer wash averages over adjacent ledges so it can flow
      // round a point or into a bay.
      let ox = 0,
        oz = 0
      for (let j = -3; j <= 3; j++) {
        const q = edge(s + j * 2)
        const w = (4 - Math.abs(j)) / 16
        ox += q.x * w
        oz += q.z * w
      }
      const contact = shelf(ledges, p, ox, oz, s, ground)
      const span = 8.6 + 1.82 * sin(s * 0.21) + 0.66 * cos(s * 0.98)
      samples.push({ ...p, ...contact, ox: (ox + contact.x) / 2, oz: (oz + contact.z) / 2, span })
    }
    stone.strip(ledges)
    strip(sheet, samples)
  }
}
