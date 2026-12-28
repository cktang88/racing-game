import { MathUtils } from 'three'
import { deep, black, carbon, steel, silver, mix, range, loft, tau } from './car-curves.js'

const { smoothstep } = MathUtils
const { sin, cos } = Math

// The spoiler grows out of the roof and wraps around the D pillar.
// A central lower bridge carries the stop lamp. Each raised outer
// blade spans an open slot between the bridge and the carbon end cap.
function visor(m, s, detailed, fin) {
  const span = fin ? 0.827 : 0.793
  const blade = (x, lift, z) => [s * x, 1.432 - 0.075 * x * x + lift, z - 0.046 * x * x]
  const xs = range(detailed ? 22 : 9, 0, span)
  const base = xs.map(x => {
    const angle = smoothstep(x, 0.417, span)
    const arc = smoothstep(x, 0.621, span)
    const delta = 0.018 * angle - 0.046 * arc
    const at = (h, z) => blade(x, h + delta, z + 0.046 * angle)
    return [
      at(-0.044, 1.48),
      at(0.003, 1.543),
      at(0.016, 1.686),
      at(0.017, 1.884),
      at(0.018, 1.961),
      at(0.013, 1.985),
      at(-0.002, 1.988),
      at(-0.035, 1.972),
      at(-0.052, 1.927),
      at(-0.063, 1.808),
      at(-0.062, 1.641),
      at(-0.044, 1.48)
    ]
  })
  const strip = (finish, a, b, tint) =>
    m.patch(
      finish,
      base.map(r => r.slice(a, b + 1)),
      tint
    )
  strip('paint', 0, 3)
  strip('weave', 3, 5)
  strip('trim', 5, 7, carbon)
  strip('weave', 7, 11)
  const cap = base.at(-1)
  m.patch('weave', [cap, cap.map(() => cap[3])])

  // The centre guide is recessed below the chamfered trailing edge.
  const brake = range(detailed ? 17 : 5, 0, 0.343)
  m.patch(
    'trim',
    brake.map(x => [
      blade(x, 0.016, 1.983),
      blade(x, 0.011, 1.994),
      blade(x, -0.021, 1.994),
      blade(x, -0.031, 1.982)
    ]),
    black
  )
  m.patch(
    'lamp',
    brake.map(x => {
      const width = 0.011 * (1 - 0.716 * smoothstep(x, 0.314, 0.343))
      return [-1, -0.55, 0, 0.55, 1].map(t => blade(x, -0.005 + t * width, 1.998 - 0.002 * t * t))
    })
  )
  // Two short piers are the only solid material between the foils.
  const at = (x, y, z) => {
    const sweep = smoothstep(x, 0.279, span)
    const toe = smoothstep(x, 0.683, span)
    return blade(x, y + 0.018 * sweep - 0.025 * toe, z + 0.091 * sweep)
  }
  const spanwise = range(detailed ? 11 : 5, 0.278, span)
  const bladeProfile = spanwise.map(x => [
    at(x, 0.036, 1.719),
    at(x, 0.061, 1.78),
    at(x, 0.071, 1.854),
    at(x, 0.076, 1.977),
    at(x, 0.071, 1.991),
    at(x, 0.059, 1.994),
    at(x, 0.048, 1.987),
    at(x, 0.041, 1.906),
    at(x, 0.033, 1.745),
    at(x, 0.036, 1.719)
  ])
  m.patch(
    'weave',
    bladeProfile.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    bladeProfile.map(r => r.slice(3, 6)),
    carbon
  )
  m.patch(
    'weave',
    bladeProfile.map(r => r.slice(5))
  )
  for (const end of [bladeProfile[0], bladeProfile.at(-1)]) m.patch('weave', [end, end.map(() => end[0])])
  for (const [a, b] of [
    [0.278, 0.357],
    [span - 0.081, span]
  ]) {
    const pier = range(detailed ? 4 : 2, a, b).map(x => [
      at(x, -0.052, 1.612),
      at(x, 0.02, 1.676),
      at(x, 0.058, 1.776),
      at(x, 0.053, 1.941),
      at(x, 0.041, 1.982),
      at(x, -0.026, 1.968),
      at(x, -0.064, 1.903),
      at(x, -0.089, 1.788),
      at(x, -0.052, 1.612)
    ])
    m.patch(
      'paint',
      pier.map(r => r.slice(0, 3))
    )
    m.patch(
      'weave',
      pier.map(r => r.slice(2))
    )
    for (const end of [pier[0], pier.at(-1)]) m.patch('trim', [end, end.map(() => end[2])], deep)
  }
  // Diagonal support follows the change in pitch behind the roof bow.
  const shoulder = range(detailed ? 5 : 2, 0.602, 0.747).map(x => [
    blade(x, -0.111, 1.518),
    blade(x, -0.009, 1.516),
    blade(x, 0.02, 1.768),
    blade(x, -0.016, 1.936),
    blade(x, -0.119, 1.922),
    blade(x, -0.173, 1.853),
    blade(x, -0.121, 1.678),
    blade(x, -0.111, 1.518)
  ])
  m.patch(
    'paint',
    shoulder.map(r => r.slice(0, 3))
  )
  m.patch(
    'weave',
    shoulder.map(r => r.slice(2))
  )
  for (const end of [shoulder[0], shoulder.at(-1)]) m.patch('trim', [end, end.map(() => end[2])], deep)
}

function paddle(m, s, detailed, fin) {
  // The side faces are cast carbon with a polished toe. The long option
  // carries swept stabilisers, lit from the rear and pierced by two bolts.
  const angle = fin ? 0.416 : 0.259
  const point = (z, y, w) => [s * (0.705 + 0.148 * (z - 1.519) + angle * (y - 1.45) + w), y - 0.027, z]
  const outline = fin
    ? [
        [1.451, 1.39],
        [1.484, 1.459],
        [1.689, 1.519],
        [1.983, 1.802],
        [2.088, 1.827],
        [2.129, 1.814],
        [2.109, 1.53],
        [2.095, 1.443],
        [2.021, 1.377],
        [1.807, 1.304],
        [1.615, 1.326],
        [1.451, 1.39]
      ]
    : [
        [1.51, 1.39],
        [1.55, 1.438],
        [1.828, 1.463],
        [1.984, 1.492],
        [2.032, 1.51],
        [2.061, 1.506],
        [2.062, 1.48],
        [2.012, 1.421],
        [1.831, 1.352],
        [1.643, 1.34],
        [1.51, 1.39]
      ]
  const loop = detailed ? loft(outline, 3) : outline
  const center = [fin ? 1.963 : 1.899, fin ? 1.502 : 1.434]
  const ring = (r, w) => loop.map(([z, y]) => point(mix(z, center[0], r), mix(y, center[1], r), w))
  if (fin) m.patch('paint', [ring(0.107, 0.016), ring(0.06, 0.029), ring(0.026, 0.024), ring(0, 0.003)])
  m.patch('weave', [
    ring(1, -0.049),
    ring(0.076, -0.049),
    ring(0.023, -0.044),
    ring(0, -0.032),
    ring(0, 0.004)
  ])
  m.patch('trim', [ring(0.009, 0.008), ring(0.121, 0.014), ring(0.251, 0.01), ring(1, 0.005)], carbon)
  if (fin) {
    const flow = range(detailed ? 9 : 4)
    const paint = flow.map(t => {
      const z = mix(1.725, 2.097, t)
      const h = 1.479 + 0.296 * t
      const w = 0.007 + 0.103 * t
      return [point(z, h - w, 0.022), point(z, h, 0.018), point(z, h + 0.016, 0.012)]
    })
    m.patch('paint', paint)
    const strip = flow.map(t => {
      const z = 2.105 + 0.031 * t
      const y = 1.481 + 0.29 * t
      return [point(z, y, -0.041), point(z + 0.006, y, -0.022), point(z, y, 0.002)]
    })
    m.patch('lamp', strip)
  }
  if (detailed) {
    const qs = range(10, 0, tau)
    for (const [z, y] of [
      [1.799, 1.407],
      [1.999, 1.471]
    ]) {
      const dial = (r, w) => qs.map(t => point(z + r * cos(t), y + r * sin(t), w))
      m.patch('trim', [dial(0.018, 0.003), dial(0.016, 0.021), dial(0.014, 0.024), dial(0.009, 0.023)], steel)
      m.patch('trim', [dial(0.009, 0.023), dial(0.007, 0.026), dial(0, 0.026)], silver)
    }
  }
}

export function kit(m, aero, detailed) {
  if (aero !== 'sport' && aero !== 'fin') return
  for (const s of [-1, 1]) {
    visor(m, s, detailed, aero === 'fin')
    paddle(m, s, detailed, aero === 'fin')
  }
}
