import { frame } from './lido-batch.js'

const { abs, ceil, cos, max, min, sin } = Math

// Put the lowest occupied floor just above the uphill end of the
// frontage. The foundation, arches and everything under the awning
// move as one rigid building. Its paving still follows the hill.
export function streetFrame(origin, yaw, soil, half, front, sill) {
  if (!soil) return frame(origin, yaw)
  const base = frame(origin, yaw)
  let high = -Infinity
  for (let j = -5; j <= 5; j++) {
    const [x, , z] = base((half * j) / 5, 0, front)
    high = max(high, soil(x, z))
  }
  return frame([origin[0], high - sill + 0.066, origin[2]], yaw)
}

// Short independent flights lead up to the doors. Follow the surveyed
// height along the nosing, sinking the bottom riser at its downhill end.
// The shallower hollow in the middle of each tread catches grazing sun.
export function doorsteps(b, soil, f, centre, y, front, width, run = 1.92) {
  if (!soil) return
  const base = f(centre, y, front)
  const half = width / 2
  const low = z => {
    let h = Infinity
    for (const d of [-half, 0, half]) {
      const p = f(centre + d, y, z)
      h = min(h, soil(p[0], p[2]) - p[1])
    }
    return h
  }
  const count = max(1, min(ceil(-low(front) / 0.18), Math.floor(run / 0.235)))
  const tread = min(0.34, run / count)
  const bottom = low(front + tread * count)
  const rise = max(0.12, -bottom / count)
  const seed = base[0] * 0.23 - base[2] * 0.35
  const colour = sin(seed) > 0 ? 0xf0e1bc : 0xd9c7ac
  const finish = b.materials?.carving ? 'carving' : 'ashlar'
  for (let i = 0; i < count; i++) {
    const z = front + (i + 1) * tread
    const top = y - i * rise - 0.012
    const toe = min(top - 0.13, y + low(z) - 0.07)
    const worn = 0.008 + 0.012 * (1 + cos(seed + i * 1.63))
    const reach = half + i * 0.018
    const point = (j, h, dz) => f(centre + j * reach, h, z + dz)
    const rim = (h, dz, light, wear) =>
      [-1, 0, 1].map(j => {
        const erosion = wear * (1 - abs(j)) * worn
        const u = (j * reach) / 3 + seed
        return [...point(j, h - erosion, dz - erosion), u, (z - h + dz) / 3, light * (1 + 0.092 * sin(u * 8))]
      })
    b.sheet(
      [
        rim(i === count - 1 ? toe : max(toe, top - rise - 0.08), -0.012, 0.31, 0),
        rim(top - 0.037, 0, 0.72, 0.62),
        rim(top, -0.031, 1, 1),
        rim(top, -tread - 0.026, 0.61, 0)
      ],
      colour,
      finish
    )
    for (const side of [-1, 1])
      b.face(
        [
          point(side, toe, -tread - 0.026),
          point(side, toe, -0.012),
          point(side, top - 0.035, 0),
          point(side, top, -0.031),
          point(side, top, -tread - 0.026)
        ],
        colour,
        finish,
        null,
        0.28,
        0.79
      )
  }
}
