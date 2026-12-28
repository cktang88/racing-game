import { MathUtils } from 'three'

export function profile(rows, z) {
  const i = Math.max(
    0,
    rows.findLastIndex(row => row[0] < z)
  )
  const a = rows[i],
    b = rows[i + 1]
  const prev = rows[i - 1] || a,
    next = rows[i + 2] || b
  const dz = b[0] - a[0],
    t = (z - a[0]) / dz,
    s = 1 - t
  return a.slice(1).map((v, k) => {
    const j = k + 1
    const m = (dz * (b[j] - prev[j])) / (b[0] - prev[0])
    const n = (dz * (next[j] - v)) / (next[0] - a[0])
    return v * s * s * (1 + 2 * t) + b[j] * t * t * (1 + 2 * s) + s * t * (s * m - t * n)
  })
}

export const mix = MathUtils.lerp
export const tau = Math.PI * 2
export const range = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
export const deep = 0x10121a,
  carbon = 0x292b33,
  silver = 0xbbc6ce,
  steel = 0x555a63
export const tire = 0x14151a,
  black = 0x050508

// Cubic loft through the rails. Endpoints are shared with adjoining patches.
export function loft(points, subdivisions) {
  const out = []
  for (let j = 0; j < points.length - 1; j++) {
    const a = points[Math.max(0, j - 1)],
      b = points[j],
      c = points[j + 1],
      d = points[Math.min(j + 2, points.length - 1)]
    for (let step = 0; step < subdivisions; step++) {
      const t = step / subdivisions
      out.push(
        b.map(
          (v, i) =>
            v +
            0.5 *
              t *
              (c[i] - a[i] + t * (2 * a[i] - 5 * v + 4 * c[i] - d[i] + t * (3 * (v - c[i]) + d[i] - a[i])))
        )
      )
    }
  }
  out.push(points.at(-1))
  return out
}

// Cross sections in metres. The centre of the floor is the origin, nose at -Z.
export const axles = [-1.405, 1.41]
export const radius = 0.366
export const lensTint = 0x530815

function wheelOpening(z) {
  const d = Math.min(...axles.map(a => Math.abs(z - a)))
  if (d > 0.434) return 0.165
  if (d > 0.405) return mix(radius, 0.165, (d - 0.405) / 0.029)
  return radius + Math.sqrt(0.405 ** 2 - d * d)
}

export function section(z, s, shape, trike = false) {
  const [w, center, peak, belt] = profile(shape, z)
  const bottom = trike && z > 0 ? 0.165 : wheelOpening(z)
  const h = Math.max(belt, bottom + 0.032) + Math.max(0, 0.09 - Math.abs(belt - bottom - 0.032)) ** 2 / 0.36
  const p = (u, y) => [s * w * u, y, z]
  const gap = peak - center
  const blade = shape.blade
  const arc = [
    p(0, center),
    p(0.245, center - 0.005),
    p(0.418, center - 0.013),
    p(0.511, center + 0.08 * gap),
    p(0.576, center + (blade ? 0.097 : 0.285) * gap),
    p(0.674, center + (blade ? 0.394 : 0.63) * gap),
    p(0.762, center + (blade ? 0.743 : 0.91) * gap),
    p(blade ? 0.851 : 0.826, peak),
    p(0.878, peak - (blade ? 0.004 : 0.009)),
    p(0.934, mix(peak, h, 0.194)),
    p(0.976, mix(peak, h, blade ? 0.753 : 0.454)),
    p(0.996, mix(peak, h, 0.805)),
    p(1, h)
  ]
  return { arc, w, h, bottom, z, s, shape }
}

// Door waist folds inward toward an intake ahead of each rear wheel.
export function doorPoint({ s, w, z, h, bottom, shape }, v, offset = 0) {
  const trough = Math.sin(Math.PI * v) ** 2
  const door = MathUtils.smoothstep(z, -1, -0.53) * (1 - MathUtils.smoothstep(z, 0.64, 1))
  const depth = shape.doorRelief ?? 1
  const hollow = depth * (0.031 + 0.064 * MathUtils.smoothstep(z, -0.42, 0.76))
  const pull = (0.083 * Math.max(0, 0.55 - bottom)) / 0.4
  const x =
    w - v * pull - trough * door * hollow + 0.009 * Math.sin(v * Math.PI * 2) + (shape.flute?.(z, v) ?? 0)
  return [s * (x + offset), mix(h, bottom, v), z]
}

// The nearly flat centre of the bonnet needs fewer intermediate points
// than the fenders. Use the same stations where the deck meets the tail.
export function deckRail(row, detailed) {
  if (!detailed) return row.arc
  return loft(row.arc, 2).filter((_, i) => i !== 1 && i !== 3 && i !== 5)
}
