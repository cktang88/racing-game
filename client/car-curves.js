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
const body = [
  // Z, half width, centre height, shoulder, belt line
  [-2.315, 0.895, 0.452, 0.494, 0.348],
  [-2.21, 0.963, 0.508, 0.586, 0.416],
  [-1.96, 1.019, 0.568, 0.752, 0.527],
  [-1.68, 1.039, 0.625, 0.868, 0.63],
  [-1.4, 1.05, 0.675, 0.897, 0.681],
  [-1.02, 1.007, 0.731, 0.828, 0.611],
  [-0.68, 0.959, 0.756, 0.788, 0.57],
  [-0.06, 0.933, 0.769, 0.793, 0.557],
  [0.462, 0.961, 0.753, 0.848, 0.623],
  [0.89, 1.049, 0.718, 0.974, 0.72],
  [1.376, 1.088, 0.698, 1.029, 0.762],
  [1.75, 1.071, 0.819, 0.975, 0.731],
  [2.052, 1.024, 0.882, 0.939, 0.721],
  [2.254, 0.988, 0.913, 0.929, 0.678]
]

// Falco has a low nose, diagonal cut along the flanks and a high tail.
// Sirena's nearly level belt line and long bonnet lead into a short boot.
// Keep the tyre arches, mirrors and collision envelope on the same hard points.
const interceptorBody = [
  [-2.315, 0.895, 0.401, 0.485, 0.362],
  [-2.19, 0.963, 0.433, 0.553, 0.409],
  [-1.96, 1.035, 0.509, 0.735, 0.542],
  [-1.68, 1.048, 0.572, 0.837, 0.683],
  [-1.4, 1.057, 0.631, 0.863, 0.736],
  [-1.04, 1.011, 0.672, 0.801, 0.652],
  [-0.69, 0.972, 0.702, 0.77, 0.617],
  [-0.14, 0.94, 0.753, 0.789, 0.646],
  [0.324, 0.952, 0.779, 0.848, 0.692],
  [0.704, 1.015, 0.747, 0.917, 0.761],
  [1.05, 1.065, 0.756, 0.956, 0.793],
  [1.41, 1.087, 0.783, 0.978, 0.825],
  [1.837, 1.08, 0.843, 0.99, 0.818],
  [2.058, 1.052, 0.879, 0.979, 0.77],
  [2.254, 0.988, 0.885, 0.944, 0.72]
]
const driftBody = [
  [-2.315, 0.895, 0.588, 0.572, 0.448],
  [-2.175, 0.977, 0.667, 0.66, 0.531],
  [-1.923, 1.004, 0.722, 0.786, 0.61],
  [-1.68, 1.014, 0.757, 0.863, 0.66],
  [-1.4, 1.024, 0.787, 0.889, 0.681],
  [-1.029, 0.986, 0.799, 0.859, 0.676],
  [-0.44, 0.967, 0.804, 0.838, 0.682],
  [0.134, 0.958, 0.81, 0.847, 0.691],
  [0.748, 1.009, 0.819, 0.912, 0.717],
  [1.1, 1.032, 0.846, 0.974, 0.762],
  [1.41, 1.051, 0.922, 1.003, 0.784],
  [1.75, 1.042, 0.936, 0.979, 0.769],
  [2.033, 1.017, 0.95, 0.974, 0.762],
  [2.254, 0.988, 0.976, 0.969, 0.711]
]
export const bodyFor = model => (model === 'pursuit' ? interceptorBody : model === 'flow' ? driftBody : body)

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
  const blade = shape.blade || shape === interceptorBody
  const flat = shape === driftBody
  const arc = [
    p(0, center),
    p(0.245, center - 0.005),
    p(0.418, center - 0.013),
    p(0.511, center + 0.08 * gap),
    p(0.576, center + (blade ? 0.097 : 0.285) * gap),
    p(0.674, center + (blade ? 0.394 : 0.63) * gap),
    p(0.762, center + (blade ? 0.743 : 0.91) * gap),
    p(blade ? 0.851 : 0.826, peak),
    p(flat ? 0.902 : 0.878, peak - (blade ? 0.004 : 0.009)),
    p(flat ? 0.955 : 0.934, mix(peak, h, flat ? 0.119 : 0.194)),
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
  const depth = shape.doorRelief ?? (shape === driftBody ? 0.32 : shape === interceptorBody ? 1.21 : 1)
  const hollow = depth * (0.031 + 0.064 * MathUtils.smoothstep(z, -0.42, 0.76))
  const pull = (0.083 * Math.max(0, 0.55 - bottom)) / 0.4
  const x = w - v * pull - trough * door * hollow + 0.009 * Math.sin(v * Math.PI * 2)
  return [s * (x + offset), mix(h, bottom, v), z]
}

// The nearly flat centre of the bonnet needs fewer intermediate points
// than the fenders. Use the same stations where the deck meets the tail.
export function deckRail(row, detailed) {
  if (!detailed) return row.arc
  return loft(row.arc, 2).filter((_, i) => i !== 1 && i !== 3 && i !== 5)
}
