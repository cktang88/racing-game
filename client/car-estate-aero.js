import { MathUtils } from 'three'
import { deep, black, carbon, steel, silver, mix, range, loft, tau } from './car-curves.js'

const { smoothstep } = MathUtils
const { sin, cos } = Math

// A bonded shoe over the top of the hatch carries the vented roof
// spoiler. The lip clears the upper edge of the backlight.
function visor(m, s, detailed, fin) {
  const p = (x, y, z) => [s * x, y, z]
  const arc = (x, up, z) => p(x, 1.464 - 0.075 * x * x + up, z - 0.031 * x * x)
  const span = fin ? 0.833 : 0.815
  const slots = range(detailed ? 13 : 5, 0, span)
  const blade = slots.map(x => {
    const tip = smoothstep(x, 0.475, span)
    const edge = smoothstep(x, 0.701, span)
    const w = 0.081 * tip - 0.019 * edge
    const at = (h, z) => arc(x, h + 0.021 * edge, z + w)
    return [
      at(0.021, 1.726),
      at(0.034, 1.747),
      at(0.041, 1.789),
      at(0.052, 1.93),
      at(0.078, 2.009),
      at(0.077, 2.026),
      at(0.041, 2.027),
      at(0.015, 2.021),
      at(0.006, 2.002),
      at(-0.007, 1.923),
      at(-0.011, 1.847),
      at(-0.003, 1.761),
      at(0.021, 1.726)
    ]
  })
  m.patch(
    'paint',
    blade.map(r => r.slice(0, 5))
  )
  m.patch(
    'weave',
    blade.map(r => r.slice(4, 6))
  )
  m.patch(
    'weave',
    blade.map(r => r.slice(6, 9))
  )
  m.patch(
    'trim',
    blade.map(r => r.slice(8)),
    deep
  )
  m.patch(
    'trim',
    blade.map(r => r.slice(5, 7)),
    carbon
  )
  const plate = blade.at(-1)
  m.patch('weave', [plate, plate.map(() => plate[2])])
  const outer = range(detailed ? 8 : 3, 0.494, 0.724)
  const uprights = outer.map(x => {
    const heel = smoothstep(x, 0.503, 0.593)
    const toe = smoothstep(x, 0.657, 0.722)
    const at = (h, z) => arc(x, h, z)
    return [
      at(-0.046, 1.591 + 0.051 * heel),
      at(0.003, 1.661 + 0.042 * heel),
      at(0.025, 1.784 + 0.069 * heel),
      at(0.017, 1.938 + 0.067 * heel),
      at(-0.056, 1.919 + 0.054 * heel),
      at(-0.138 - 0.021 * toe, 1.813),
      at(-0.107 - 0.023 * toe, 1.703),
      at(-0.046, 1.591 + 0.051 * heel)
    ]
  })
  m.patch(
    'paint',
    uprights.map(r => r.slice(0, 4))
  )
  m.patch(
    'weave',
    uprights.map(r => r.slice(3))
  )
  for (const row of [uprights[0], uprights.at(-1)]) m.patch('trim', [row, row.map(() => row[2])], carbon)
  if (detailed) {
    // Raised edge across the leading lip of the boot and two bridge
    // vanes under the centre of the spoiler.
    for (const x of [0.182, 0.339]) {
      const web = [
        arc(x, -0.051, 1.677),
        arc(x, 0.017, 1.79),
        arc(x, 0.003, 1.89),
        arc(x, -0.1, 1.802),
        arc(x, -0.081, 1.699)
      ]
      m.solid('weave', web, [s * 0.016, 0, 0])
    }
    const rim = range(16, 0, 0.689).map(x => [
      arc(x, -0.061, 1.621),
      arc(x, -0.023, 1.642),
      arc(x, -0.021, 1.667),
      arc(x, -0.08, 1.697)
    ])
    m.patch('trim', rim, deep)
  }
  const led = range(detailed ? 8 : 4, 0, 0.407).map(x => {
    const at = (h, d) => arc(x, h + 0.0015 * smoothstep(x, 0.353, 0.402), 2.029 + d)
    return [at(0.018, -0.002), at(0.028, 0.003), at(0.06, 0.003), at(0.066, -0.002)]
  })
  m.patch('trim', led, black)
  m.patch(
    'lamp',
    range(detailed ? 10 : 4, 0, 0.391).map(x => {
      const w = 1 - 0.64 * smoothstep(x, 0.342, 0.391)
      return [-1, -0.51, 0, 0.51, 1].map(t => arc(x, 0.041 + 0.012 * w * t, 2.035 - 0.002 * t * t))
    })
  )
  if (!detailed) return
  // Repeating red, vermilion and aluminium witness bars on the wing.
  for (let i = 0; i < 3; i++) {
    const x = 0.456 + 0.036 * i
    const marker = (x, h) => arc(x, h, 2.031 + 0.081 * smoothstep(x, 0.475, span))
    m.patch(
      'trim',
      [
        [marker(x, 0.018), marker(x + 0.022, 0.018)],
        [marker(x + 0.026, 0.068), marker(x + 0.049, 0.068)]
      ],
      [0xd31a0e, 0xb32e1d, silver][i]
    )
  }
}

function paddle(m, s, detailed, fin) {
  // The side faces are cast carbon with a polished toe. The long option
  // carries swept stabilisers, lit from the rear and pierced by two bolts.
  const angle = fin ? 0.416 : 0.259
  const point = (z, y, w) => [s * (0.73 + 0.136 * (z - 1.519) + angle * (y - 1.45) + w), y, z]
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
        [1.651, 1.376],
        [1.693, 1.414],
        [1.828, 1.463],
        [1.984, 1.53],
        [2.063, 1.568],
        [2.088, 1.557],
        [2.095, 1.492],
        [2.067, 1.424],
        [1.831, 1.352],
        [1.707, 1.348],
        [1.651, 1.376]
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
      [2.015, 1.478]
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

// Place the high wing above the roof instead of the short rear deck.
// The trike has a shorter rear window and a tapered hatch.
export function mount(frame, aero, trike) {
  if (aero === 'wing') {
    if (trike) {
      frame.scale.set(0.72, 0.584, 0.543)
      frame.position.set(0, 0.927, 0.281)
    } else {
      frame.scale.set(1, 0.724, 0.75)
      frame.position.set(0, 0.766, 0.128)
    }
  } else if (trike) {
    frame.scale.set(0.69, 0.565, 0.745)
    frame.position.set(0, 0.715, 0.153)
  }
}
