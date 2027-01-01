// Milled accessories in the garage only. Each finish joins an existing
// wing batch. Measurements stay in the mounting frame shared by the wings.
import { ShapeUtils, Vector2 } from 'three'
import { black, carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'

const bronze = 0xa67838,
  alloy = 0x91a1b2

// A steel shank passes through the adjustment plate. Leave a machined
// washer, a hexagonal drive and the smaller lock nut visible on the back.
export function socket(m, p, x, y, z, r, depth) {
  const point = (q, a, d) => p(x + d, y + r * a * Math.sin(q), z + r * a * Math.cos(q))
  const arc = range(r < 0.017 ? 12 : 18, 0, tau)
  const rings = (tint, profile) =>
    m.patch(
      'trim',
      arc.map(q => profile.map(([a, d]) => point(q, a, d))),
      tint
    )
  rings(steel, [
    [0.48, -depth],
    [0.48, -0.003],
    [1.04, -0.003],
    [1.09, 0.0008],
    [1.07, 0.002],
    [0.984, 0.0031],
    [0.727, 0.0031]
  ])
  rings(black, [
    [0.719, 0.0029],
    [0.835, 0.0032],
    [0.835, 0.0045],
    [0.728, 0.0045]
  ])
  rings(silver, [
    [0.735, 0.003],
    [0.742, 0.005],
    [0.705, 0.0075],
    [0.641, 0.0083],
    [0.387, 0.0083]
  ])
  const hex = (q, d, k) => point(q, k / Math.cos((q % (tau / 6)) - tau / 12), d)
  function head(row, tint) {
    m.patch('trim', arc.map(row), tint)
  }
  head(q => [point(q, 0.389, 0.0083), hex(q, 0.0083, 0.283), hex(q, 0.007, 0.252)], alloy)
  head(q => [hex(q, 0.007, 0.252), hex(q, 0.003, 0.252), point(q, 0, 0.003)], deep)
  head(
    q => [
      hex(q, -depth + 0.006, 0.614),
      hex(q, -depth, 0.614),
      hex(q, -depth - 0.001, 0.486),
      point(q, 0, -depth - 0.001)
    ],
    steel
  )
}

function contour(points, radius) {
  const ring = []
  for (let i = 0; i < points.length; i++) {
    const [z, y, r = radius] = points[i]
    const join = step => {
      const [u, v] = points[(i + step + points.length) % points.length]
      const t = Math.min(0.432, r / Math.hypot(u - z, v - y))
      return [mix(z, u, t), mix(y, v, t)]
    }
    const [a, b] = join(-1),
      [c, d] = join(1)
    for (const t of range(5)) {
      ring.push(new Vector2(mix(mix(a, z, t), mix(z, c, t), t), mix(mix(b, y, t), mix(y, d, t), t)))
    }
  }
  return ring
}

// Cut through both faces of the plate. A bevel around each opening
// separates the brushed face from its darker inner wall.
function milled(m, p, low, high, outline, windows, tint, radius = 0.024) {
  const rim = contour(outline, radius)
  const slots = windows.map(points => contour(points, 0.023))
  const triangles = ShapeUtils.triangulateShape(rim, slots)
  const all = [rim, ...slots]
  for (const x of [low, high]) {
    const face = all.flat().map(({ x: z, y }) => p(x, y, z))
    const start = (m.batches.get('trim')?.points.length || 0) / 3
    m.patch('trim', [face], tint)
    const { faces } = m.batches.get('trim')
    for (const [a, b, c] of triangles) faces.push(start + a, start + b, start + c)
  }
  for (const path of all) {
    const n = path.length
    const direction = ShapeUtils.isClockWise(path) ? -1 : 1
    const bevel = (high - low) * 0.096
    const edges = path.map(({ x: z, y }, i) => {
      const before = path[(i + n - 1) % n],
        after = path[(i + 1) % n]
      const a = before.y - after.y,
        b = after.x - before.x
      const d = ((path === rim ? -1 : 1) * direction * 0.002) / Math.hypot(a, b)
      const at = (x, h) => p(x, y + h * d * b, z + h * d * a)
      return [at(low, 0), at(low + bevel, 1), at(high - bevel, 1), at(high, 0)]
    })
    edges.push(edges[0])
    for (const i of [0, 1, 2])
      m.patch(
        'trim',
        edges.map(r => [r[i], r[i + 1]]),
        i === 1 ? steel : alloy
      )
  }
}

// The arm goes around the trailing edge. A clevis carries the blade from
// above, leaving an unbroken suction surface underneath the main plane.
export function overhead(m, p, seat) {
  const base = seat(0.571, 1.948) + 0.014
  const at = (u, t) => [mix(1.816 + 0.529 * t, 2.063 + 0.386 * t, u), mix(base, 1.402, t)]
  const openings = [
    [0.081, 0.312],
    [0.396, 0.614],
    [0.7, 0.906]
  ].map(([a, b]) => [at(0.167, a), at(0.847, a), at(0.799, b), at(0.185, b)])
  milled(
    m,
    p,
    0.56,
    0.582,
    [
      [1.816, base, 0.004],
      [2.063, base, 0.004],
      [2.449, 1.402, 0.039],
      [2.465, 1.443],
      [2.422, 1.57, 0.036],
      [2.062, 1.589, 0.021],
      [2.036, 1.554],
      [2.059, 1.535],
      [2.351, 1.534, 0.009],
      [2.369, 1.481, 0.008],
      [2.345, 1.402, 0.023]
    ],
    openings,
    m.sprintSwan ? carbon : bronze
  )
  const tab = [
    [2.002, 1.432],
    [2.179, 1.471],
    [2.136, 1.563],
    [2.041, 1.564]
  ]
  for (const x of [0.546, 0.581]) {
    milled(m, p, x, x + 0.015, tab, [], steel, 0.015)
  }
  // Curved clamp plate follows the upper surface at the two studs.
  const pad = range(9).map(t => {
    const z = 1.971 + 0.209 * t,
      y = 1.421 + 0.056 * t
    return [
      p(0.524, y - 0.03, z),
      p(0.524, y, z),
      p(0.531, y + 0.005, z),
      p(0.61, y + 0.005, z),
      p(0.618, y, z),
      p(0.618, y - 0.031, z)
    ]
  })
  m.patch('trim', pad, carbon)
  for (const edge of [pad[0], pad.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], deep)
  for (const z of [2.012, 2.139])
    for (const x of [0.538, 0.604]) {
      const h = 1.426 + ((z - 1.971) * 0.056) / 0.209
      socket(m, (y, x, z) => p(x, y, z), h, x, z, 0.009, 0.021)
    }
  socket(m, p, 0.596, 1.55, 2.083, 0.014, 0.051)
  socket(m, p, 0.582, 1.435, 2.409, 0.019, 0.024)
  socket(m, p, 0.582, base + 0.036, 1.883, 0.011, 0.026)
  socket(m, p, 0.582, base + 0.036, 2.063, 0.011, 0.026)
}

// One shaped, open web on the split and vector kits. The dual-plane
// rally support retains a solid crossbar where the lower flap meets it.
export function web(m, p, stations, painted) {
  const root = stations[0],
    head = stations.at(-1)
  const sample = y => {
    let i = 1
    while (i < stations.length - 1 && stations[i][1] < y) i++
    const a = stations[i - 1],
      b = stations[i],
      t = (y - a[1]) / (b[1] - a[1])
    return a.map((c, j) => mix(c, b[j], t))
  }
  const at = (t, d) => {
    const [, , z, , c] = sample(mix(root[1], head[1], t))
    return [z + c * d, mix(root[1], head[1], t)]
  }
  const post = (x, y, z) => {
    const [axis, , , w] = sample(y)
    return p(axis + x * (painted ? w : 0.016), y, z)
  }
  const outline = stations
    .map(([x, y, z, w, d]) => [z + d, y])
    .concat([...stations].reverse().map(([x, y, z, w, d]) => [z - d, y]))
  const ports = painted
    ? [
        [0.216, 0.493],
        [0.671, 0.881]
      ]
    : [[0.206, 0.753]]
  const slots = ports.map(([a, b]) => [at(a, 0.647), at(b, 0.572), at(b, -0.509), at(a, -0.644)])
  milled(m, post, -1, 1, outline, slots, painted ? 0x73757b : alloy, 0.016)
  for (const t of painted ? [0.17, 0.589, 0.93] : [0.119, 0.872]) {
    const [axis, y, z, w, d] = sample(mix(root[1], head[1], t))
    const width = painted ? w : 0.016
    socket(m, p, axis + width, y, z + 0.303 * d, 0.012, 2 * width + 0.003)
  }
}

// Full-pressure face, sharp trailing wedge and a constant-thickness
// landing for illuminated edges. The rounded leading edge keeps a
// continuous highlight from the underside into the painted skin.
export function section(lamp) {
  const tip = lamp ? 0.32 : 0.117
  return [
    loft(
      [
        [1, tip],
        [0.954, tip + 0.051],
        [0.784, 0.361],
        [0.566, 0.469],
        [0.338, 0.496],
        [0.179, 0.451],
        [0.081, 0.349],
        [0.028, 0.235],
        [0.005, 0.123],
        [0, 0]
      ],
      2
    ),
    loft(
      [
        [0, 0],
        [0.006, -0.122],
        [0.035, -0.274],
        [0.103, -0.412],
        [0.236, -0.516],
        [0.373, -0.552],
        [0.561, -0.503],
        [0.761, -0.387],
        [0.951, -tip - 0.073],
        [1, -tip]
      ],
      2
    )
  ]
}

// Rounded outline for the vibration gasket. Sample the actual deck at
// each corner so the sole follows an estate roof or a sloped deck.
export function sole(outline) {
  const ring = contour(outline.slice(0, -1), 0.017).map(({ x, y }) => [x, y])
  ring.push(ring[0])
  return ring
}
