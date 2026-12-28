import {
  range,
  mix,
  loft,
  deckRail,
  doorPoint,
  section,
  deep,
  steel,
  black,
  carbon,
  silver
} from './car-curves.js'
import { MathUtils } from 'three'

const { abs, min } = Math
const { smoothstep } = MathUtils
const gunmetal = 0x414853
const amber = 0xffb506

// A chevron on an enamel mount appears on both ends of the car. The
// bevel and dark base stay legible on chrome and on black panels alike.
export function crest(m, at, x, y, size) {
  const shape = (k, h) =>
    [
      [0, -0.278],
      [0.413, 0.248],
      [0.201, 0.248],
      [0, -0.004]
    ].map(([u, v]) => at(x + u * k * size, y + v * k * size, h))
  const ring = (k, h) => {
    const r = shape(k, h)
    return [...r, r[0]]
  }
  m.patch('trim', [ring(1.27, -0.024), ring(1.17, -0.007), ring(1.09, 0)], deep)
  m.patch('trim', [ring(1.1, 0), ring(1, 0.003), ring(0.935, 0.007)], steel)
  const front = shape(0.935, 0.0075)
  m.patch(
    'trim',
    [
      [front[0], front[1]],
      [front[3], front[2]]
    ],
    silver
  )
  m.patch(
    'trim',
    [
      [at(x, y + 0.119 * size, 0.009), at(x + 0.088 * size, y + 0.237 * size, 0.009)],
      [at(x, y + 0.241 * size, 0.011), at(x + 0.088 * size, y + 0.245 * size, 0.008)]
    ],
    0xd31a0e
  )
}

function grille(m, p, detailed, side) {
  // Broad, nearly horizontal hexagonal opening. Leave the shoulders of
  // the nose painted, with the splitter and radiator tucked underneath.
  const steps = detailed ? 3 : 1
  const edge = loft(
    [
      [0, 0.669],
      [0.278, 0.672],
      [0.43, 0.675],
      [0.467, 0.667],
      [0.546, 0.591],
      [0.613, 0.529],
      [0.617, 0.502],
      [0.568, 0.393],
      [0.479, 0.227],
      [0.45, 0.208],
      [0.327, 0.203],
      [0, 0.201]
    ],
    steps
  )
  const walls = (r, d) => edge.map(([x, y]) => p(r * x, mix(0.439, y, r), d))

  const rim = walls(1.054, 0.019)
  m.patch('weave', [rim, walls(1.035, 0.029), walls(1.003, 0.033)])
  m.patch('trim', [walls(1.003, 0.033), walls(0.996, 0.034), walls(0.983, 0.03)], steel)
  m.patch('glass', [walls(0.983, 0.03), walls(0.957, 0.021), walls(0.937, 0.006), walls(0.91, -0.023)])
  const inner = walls(0.938, -0.017)
  m.patch('trim', [inner, inner.map(() => p(0, 0.43, -0.024))], black)
  if (detailed) {
    // Offset horizontal honeycomb slats. The compressed hexagons show
    // a lighter return on the top edge, with the radiator visible behind.
    const cutoff = y => (y > 0.503 ? 0.591 - (y - 0.503) * 0.978 : 0.591 - (0.503 - y) * 0.553)
    for (let j = -6; j <= 6; j++) {
      const y = 0.437 + j * 0.035
      if (j === 1) continue // Behind the plinth.
      const maxX = cutoff(y) + 0.034
      for (let i = 0; i <= 10; i++) {
        const x = (i + (j & 1) * 0.5) * 0.063
        if (x > maxX) continue
        const points = [
          [-0.0315, -0.0115],
          [-0.0315, 0.0115],
          [0, 0.0235],
          [0.0315, 0.0115]
        ]
        // The grille frame hides the return of each perimeter cell.
        const perimeter = x > maxX - 0.086 || abs(j) === 6
        const cell = (x ? points : points.slice(2)).map(([a, b]) => {
          const z = y + b
          const edge = cutoff(z)
          const u = min(x + a, edge)
          const depth = abs(j) === 6 && j * b > 0 ? -0.012 : 0.001
          const lip = [p(u, z, depth), p(min(x + 0.91 * a, edge), y + b * 0.8, depth + 0.003)]
          return perimeter ? lip : [p(u, z, -0.007), ...lip]
        })
        m.patch('trim', cell, j & 1 ? 0x292e37 : 0x30353d)
      }
    }
    // The outer cells terminate under the rolled lower edge.
    m.patch(
      'trim',
      range(12, 0, 0.432).map(x => {
        const y = 0.216 + 0.004 * smoothstep(x, 0.259, 0.431)
        return [p(x, y - 0.006, 0.014), p(x, y + 0.009, 0.008), p(x, y + 0.011, -0.013)]
      }),
      deep
    )
    for (const x of [0.202, 0.327, 0.402])
      m.patch(
        'trim',
        [
          [p(x, 0.218, -0.015), p(x + 0.006, 0.218, -0.015)],
          [p(x, 0.661, -0.015), p(x + 0.006, 0.661, -0.015)]
        ],
        deep
      )
  } else {
    for (const y of range(6, 0.254, 0.61)) {
      const x = 0.546 - abs(y - 0.486) * 0.61
      m.patch(
        'trim',
        [
          [p(0, y, 0), p(x, y, 0)],
          [p(0, y + 0.012, 0.003), p(x, y + 0.012, 0.003)]
        ],
        0x353942
      )
    }
  }
  const bar = range(detailed ? 15 : 6, 0, 0.552).map(x => [
    p(x, 0.453, 0.004),
    p(x, 0.469, 0.019),
    p(x, 0.519, 0.021),
    p(x, 0.526, 0.009)
  ])
  m.patch(
    'glass',
    bar.map(row => row.slice(0, 3))
  )
  m.patch(
    'trim',
    bar.map(row => row.slice(-2)),
    gunmetal
  )
  const plaque = (x, h, d) => p(x, 0.493 + h, 0.043 + d)
  crest(m, plaque, 0, 0, 0.184)
  if (detailed && side > 0)
    for (let i = 0; i < 3; i++) {
      const u = 0.328 + 0.028 * i
      m.patch(
        'trim',
        [
          [p(u, 0.479, 0.025), p(u + 0.019, 0.479, 0.025)],
          [p(u + 0.017, 0.51, 0.026), p(u + 0.036, 0.51, 0.026)]
        ],
        [0xd31a0e, 0xb32e1d, silver][i]
      )
    }
  const arc = (a, b) => rim.slice(a * steps, b * steps + 1)
  return { brow: arc(0, 3), upper: arc(3, 5), lower: arc(5, 9), lip: arc(9, 11).reverse() }
}

// Work from the same four rails for the stamped bumper, the dark
// inner returns and the polycarbonate cover. The outer bend goes into
// the shoulder, picking up the fore-aft sweep of the wing.
function socket(point, horizontal, vertical) {
  const u = range(horizontal)
  const v = range(vertical)
  const brow = u.map(t => point(t, 0))
  const floor = u.map(t => point(t, 1))
  const left = v.map(t => point(0, t))
  const right = v.map(t => point(1, t))
  const loop = [
    ...u.map(t => [t, 0]),
    ...v.slice(1).map(t => [1, t]),
    ...u
      .slice(0, -1)
      .reverse()
      .map(t => [t, 1]),
    ...v
      .slice(0, -1)
      .reverse()
      .map(t => [0, t])
  ]
  const rim = (r, d) => loop.map(([x, y]) => point(mix(0.5, x, r), mix(0.5, y, r), d))
  return { u, v, brow, floor, left, right, rim, point }
}

const blend = (a, b, t) => a.map((q, i) => mix(q, b[i], t))

export function valance(m, s, detailed, row) {
  const p = (x, y, d = 0) => [s * x, y, -2.34 - 0.026 * (1 - x * x) - d]
  const center = grille(m, p, detailed, s)
  const head = lamp(m, s, detailed)
  const duct = sideVent(m, s, detailed)
  const paint = m.batches.get('paint')
  const deck = paint.lofts.find(l => l.deck === s)
  const door = paint.lofts.find(l => l.door === s)
  // Move the first shoulder stations back to make room for the
  // point of the upper lens. Keep the original paint vertices and all
  // of the geometry that the door graphics use. Fade the bend out at
  // the wheel arch and before it reaches the underside of the bumper.
  const depthAt = (x, y, z) => {
    const t = smoothstep(-z, 1.819, 2.352)
    const out = smoothstep(abs(x), 0.645, 1.076)
    const crown = smoothstep(y, 0.407, 0.751)
    return z + 0.173 * t * out * crown
  }
  const turn = ([x, y, z]) => [x, y, depthAt(x, y, z)]
  for (const loft of [door, deck]) {
    const end = loft.offset + loft.width * loft.height
    for (let n = loft.offset; n < end; n++) {
      const i = n * 3
      if (paint.points[i + 2] > -1.819) break
      paint.points[i + 2] = depthAt(paint.points[i], paint.points[i + 1], paint.points[i + 2])
    }
  }
  const top = deckRail(row, detailed).map(turn)
  const side = range(door.width - 1).map(t => turn(doorPoint(row, t)))
  const put = (rows, smooth = false) => {
    const offset = paint.points.length / 3
    m.patch('paint', rows, carbon, smooth)
    return offset
  }
  // A narrow relief passes under the leading edge of the bonnet then
  // returns into the headlamp. Tie the crown and outer radius to the
  // production deck knots so metallic paint flows around the corners.
  const strip = (a, b, rows, pad = 0) => {
    const rail = a.map((p, i) =>
      rows.map(t => {
        const r = blend(p, b[i], t)
        r[2] -= pad * 4 * t * (1 - t)
        return r
      })
    )
    rail.offset = put(rail, true)
    return rail
  }
  const wide = detailed ? [0, 0.165, 0.411, 0.795, 1] : [0, 0.51, 1]
  const notch = detailed ? [0, 0.195, 0.542, 0.818, 1] : [0, 0.61, 1]
  const upper = strip(center.upper, head.left, wide, 0.002)
  const leading = [...center.brow, ...upper[0].slice(1, -1), ...head.brow]
  const crown = leading.map(([x, y, z]) => {
    const u = abs(x)
    const d = smoothstep(u, 0.476, 0.815)
    const h = mix(0.739, 0.775, d) - 0.024 * smoothstep(u, 0.861, 0.991)
    const edge = depthAt(x, h, -2.324) - 0.019 * smoothstep(u, 0.657, 0.966)
    return [
      [x, h, edge],
      [x, mix(h, y, 0.16), mix(edge, z, 0.493)],
      [x, mix(h, y, 0.667), mix(edge, z, 0.92)],
      [x, y, z]
    ]
  })
  const cap = put(crown, true)
  const low = strip(center.lower, duct.left, wide, -0.009)
  const belt = t => {
    const x = mix(head.floor[0][0], head.floor.at(-1)[0], t)
    return [x + s * (0.019 - 0.015 * t), 0.515 + 0.007 * t, -2.398 + 0.059 * t * t]
  }
  const crease = head.u.map(belt)
  const shelf = strip(head.floor, crease, notch, 0.005)
  const base = strip(crease, duct.brow, notch, -0.006)
  // Fold the two diagonal cheeks up to the exact corners of the grille.
  for (const [wall, lip] of [
    [upper, shelf],
    [low, base]
  ]) {
    const end = wall === upper ? wall.length - 1 : 0
    const a = wall === upper ? wall[end].slice().reverse() : wall[end]
    const seam = put([a, lip[0]])
    for (let i = 0; i < wide.length; i++) {
      const j = wall === upper ? wide.length - 1 - i : i
      m.stitch(wall.offset + end * wide.length + j, seam + i)
      m.stitch(lip.offset + i, seam + a.length + i)
    }
  }
  const bottom = [...center.lip, ...low.at(-1).slice(1), ...duct.floor.slice(1)]
  const foot = bottom.map(([x]) => {
    const t = smoothstep(abs(x), 0.411, 0.928)
    return [s * (abs(x) + 0.012 * t), 0.151 + 0.011 * t, -2.386 + 0.044 * t]
  })
  const ledge = strip(bottom, foot, notch, 0.003)
  m.patch(
    'weave',
    foot.map(([x, y, z]) => [
      [x, y, z],
      [x, 0.135, z - 0.004],
      [x, 0.128, z + 0.063]
    ])
  )

  const outer = [
    ...crown.at(-1),
    ...head.right.slice(1),
    ...shelf.at(-1).slice(1),
    ...base.at(-1).slice(1),
    ...duct.right.slice(1),
    ...ledge.at(-1).slice(1)
  ]
  // Shape the corner only inside the small gap to the next fender
  // station. Let the radius vanish at the top of the wing. The return
  // should be convex even around the narrow bottom edge of the duct.
  const stations = detailed ? [0, 0.149, 0.311, 0.512, 0.739] : [0, 0.306, 0.668]
  const outerRows = outer.map(a => {
    const y = a[1]
    const end = turn(doorPoint(row, MathUtils.clamp((row.h - y) / (row.h - row.bottom), 0, 1)))
    const f = 1 - smoothstep(y, 0.527, 0.756)
    return stations.map(t => {
      const p = blend(a, end, t)
      const bend = 4 * t * (1 - t) * f
      p[0] += (end[0] - a[0]) * 0.179 * bend
      p[2] -= 0.004 * bend
      return p
    })
  })
  const edge = put(outerRows, true)
  const join = m.bridge(
    outerRows.map(r => r.at(-1)),
    side,
    v => -v[1]
  )
  const headEdge = outerRows[0]
  const width = stations.length
  const link = (surface, n) => {
    const row = surface[0].length
    const start = surface.offset + (surface.length - 1) * row
    for (let i = 0; i < row; i++) m.stitch(start + i, edge + (n + i) * width)
  }
  const shoulder = crown.at(-1).length + head.right.length - 2
  link(shelf, shoulder)
  link(base, shoulder + shelf[0].length - 1)
  link(ledge, outerRows.length - ledge[0].length)
  for (let i = 0; i < outerRows.length; i++) m.stitch(edge + i * width + width - 1, join + i)
  for (let i = 1; i < side.length; i++) m.stitch(door.offset + i, join + outerRows.length + i)
  m.stitch(deck.offset + deck.width - 1, join + outerRows.length)
  for (let i = 0; i < deck.height; i++) {
    const index = door.offset + i * door.width
    if (paint.points[index * 3 + 2] >= -1.21) break
    m.stitch(deck.offset + (i + 1) * deck.width - 1, index)
  }
  // Continue the upper lip of the nose all the way to the side
  // sheet. The last few points are very close to the shoulder, so
  // join the two curves together as a single increasing-x strip.
  const bridge = m.bridge(top, [...crown.map(r => r[0]), ...headEdge.slice(1)])
  for (let i = 0; i < top.length; i++) m.stitch(deck.offset + i, bridge + i)
  for (let i = 0; i < crown.length; i++) m.stitch(cap + i * 4, bridge + top.length + i)
  for (let i = 1; i < width; i++) m.stitch(edge + i, bridge + top.length + crown.length - 1 + i)
  for (let i = 0; i < 4; i++) m.stitch(cap + (crown.length - 1) * 4 + i, edge + i * width)
  if (detailed) {
    // The two recessed washer caps end flush with the stamped cheek.
    const patch = loft(
      [
        [-0.96, -0.61],
        [-0.89, -0.92],
        [-0.55, -1],
        [0.65, -0.97],
        [0.95, -0.81],
        [1, -0.27],
        [0.948, 0.67],
        [0.705, 0.97],
        [-0.74, 0.999],
        [-0.977, 0.788],
        [-1, -0.07],
        [-0.96, -0.61]
      ],
      2
    )
    const guide = patch.map(([u, v]) => {
      const seal = (r, d) => {
        const x = 0.731 + u * r * 0.172 + 0.029 * v
        const y = 0.622 + v * r * 0.346
        const upper = head.point(x, 1)
        const lower = belt(x)
        const a = blend(upper, lower, y)
        a[2] -= 0.005 * 4 * y * (1 - y) + d
        return a
      }
      return [seal(1.009, 0.0018), seal(0.986, 0.0025), seal(0.957, 0.0024)]
    })
    m.patch('trim', guide, deep)
    // A horizontal shut line leads from the corner of the headlamp
    // to the flare on the leading edge of the wheel opening.
    const end = shelf.at(-1)[0]
    const at = (z, y) => {
      const r = section(z, s, m.body)
      return turn(doorPoint(r, (r.h - y) / (r.h - r.bottom), 0.004))
    }
    const arch = outerRows[shoulder].map(([x, y, z]) => [x + s * 0.003, y, z - 0.002])
    for (const z of range(13, -2.315, -1.832)) {
      const y = end[1] + (z + 2.315) * 0.046
      arch.push(at(z, y))
    }
    m.patch(
      'trim',
      arch.map(([x, y, z]) => [
        [x, y + 0.0016, z],
        [x, y - 0.0016, z]
      ]),
      deep
    )
  }
  const shut = crown.filter(r => abs(r[0][0]) < 0.469).map(r => r[0])
  shut.push([s * 0.469, 0.74, -2.324])
  m.patch(
    'trim',
    shut.map(([x, y, z]) => [
      [x, y + 0.002, z - 0.001],
      [x, y + 0.001, z - 0.005]
    ]),
    deep
  )
  splitter(m, s, detailed, p)
}

// The three separate projector cups and the daytime comb follow the
// sweep of a common lens. A small dark lip shades the leading edge.
function lamp(m, s, detailed) {
  const lens = (u, v, d = 0) => {
    const bend = (1 - 4 * v * (1 - v)) ** 5
    u += 0.016 * bend * (1 - 2 * u) ** 7
    v += 0.061 * bend * (1 - 2 * u) ** 8 * (1 - 2 * v)
    const r = u * u * (1.06 - 0.06 * u)
    const upper = 0.704 + 0.035 * u + 0.006 * r
    const lower = 0.558 + 0.01 * u + 0.012 * r
    const x = mix(0.535 + 0.44 * u, 0.654 + 0.281 * u, v) + 0.013 * r * 4 * v * (1 - v)
    const y = mix(upper, lower, v)
    const z =
      mix(-2.372 + 0.152 * r, -2.389 + 0.065 * r, v) - 0.008 * 4 * u * (1 - u) - 0.004 * 4 * v * (1 - v)
    return [s * x, y, z - d]
  }
  const g = socket(lens, detailed ? 16 : 7, detailed ? 6 : 2)
  const rim = g.rim
  m.patch('glass', [rim(1, 0), rim(0.978, 0.004), rim(0.935, 0.002), rim(0.896, -0.039)])
  m.patch(
    'trim',
    g.u.map(u => g.v.map(v => lens(u, v, -0.043))),
    black
  )
  if (detailed) m.patch('trim', [rim(0.951, 0.001), rim(0.929, 0.001), rim(0.904, -0.012)], steel)
  const point = (u, v, d) => lens(u, v, -0.021 + d)
  for (const x of [0.193, 0.41, 0.638]) {
    const y = 0.661
    const ring = (r, d) =>
      [
        [-1, -0.66],
        [-0.78, -1],
        [0.8, -1],
        [1, -0.54],
        [1, 0.68],
        [0.78, 1],
        [-0.79, 1],
        [-1, 0.616],
        [-1, -0.66]
      ].map(([a, b]) => point(x + a * r * (0.111 - 0.022 * x), y + b * r * 0.142, d))
    if (detailed) {
      m.patch('trim', [ring(1.086, -0.028), ring(1.014, -0.003), ring(0.905, 0), ring(0.841, -0.01)], steel)
      m.patch('glass', [ring(0.861, -0.008), ring(0.747, -0.006), ring(0.407, 0.001), ring(0, 0.002)])
      m.patch('trim', [ring(0.726, 0.001), ring(0.631, 0.002), ring(0.569, -0.001)], 0x85abbd)
      m.patch('trim', [ring(0.574, -0.001), ring(0.3, 0.001), ring(0, 0.002)], deep)
      m.patch('trim', [ring(1.007, -0.002).slice(4, 8), ring(0.968, 0.001).slice(4, 8)], silver)
    }
    m.patch('light', [
      [point(x - 0.054, y - 0.029, 0.005), point(x + 0.047, y - 0.03, 0.005)],
      [point(x - 0.047, y + 0.028, 0.005), point(x + 0.048, y + 0.028, 0.005)]
    ])
  }
  const rail = loft(
    [
      [0.089, 0.264],
      [0.212, 0.311],
      [0.534, 0.324],
      [0.763, 0.314],
      [0.851, 0.309],
      [0.881, 0.368],
      [0.884, 0.524],
      [0.853, 0.696],
      [0.825, 0.763]
    ],
    detailed ? 3 : 1
  )
  const arc = rail.map(([u, v]) => [
    point(u - 0.016 * smoothstep(v, 0.304, 0.506), v - 0.017, 0.013),
    point(u + 0.013 * smoothstep(v, 0.299, 0.468), v + 0.024, 0.013)
  ])
  if (detailed)
    m.patch(
      'trim',
      rail.map(([u, v]) => [
        point(u - 0.025 * smoothstep(v, 0.304, 0.506), v - 0.029, 0.003),
        point(u, v - 0.021, 0.005),
        point(u + 0.024 * smoothstep(v, 0.304, 0.506), v + 0.083, 0.003)
      ]),
      steel
    )
  m.patch('light', arc)
  for (let j = 0; j < (detailed ? 8 : 5); j++) {
    const u = 0.135 + (detailed ? 0.085 : 0.139) * j
    const h = 0.091 + 0.017 * u
    const w = 0.033 + 0.0037 * u
    const v = 0.296 + 0.035 * u
    if (detailed)
      m.patch(
        'trim',
        [
          [point(u - 0.009, v + 0.004, 0.006), point(u + w + 0.008, v + 0.004, 0.006)],
          [point(u + 0.041, v - h - 0.041, 0.006), point(u + 0.045 + w, v - h - 0.037, 0.006)]
        ],
        steel
      )
    m.patch('light', [
      [point(u, v, 0.013), point(u + w, v, 0.013)],
      [point(u + 0.051, v - h, 0.009), point(u + w + 0.044, v - h, 0.009)]
    ])
  }
  if (detailed) {
    // Amber marker in the curved outer tip of the headlamp.
    m.patch(
      'trim',
      range(7, 0.25, 0.77).map(v => [point(0.924, v, 0.01), point(0.943, v, 0.012)]),
      amber
    )
    m.patch(
      'trim',
      range(13, 0.096, 0.751).map(u => [
        point(u, 0.841, 0.004),
        point(u, 0.884, 0.005),
        point(u, 0.921, -0.005)
      ]),
      steel
    )
    for (let k = 0; k < 17; k++) {
      const u = 0.113 + 0.038 * k
      m.patch(
        'trim',
        [u, u + 0.018].map(u => [point(u, 0.85, 0.007), point(u, 0.879, 0.008)]),
        silver
      )
    }
  }
  const cover = g.u.map(u =>
    g.v.map(v => lens(u, v, 0.002 + 0.009 * 4 * u * (1 - u) + 0.009 * 4 * v * (1 - v)))
  )
  // The lamp and window share a draw. The lamp cover is clearer.
  const color = m.batches.get('canopy').colors
  const start = color.length
  m.patch('canopy', cover, undefined, true)
  for (let i = start + 3; i < color.length; i += 4) color[i] = 0.324
  return g
}

function sideVent(m, s, detailed) {
  const mouth = (u, v, d = 0) => {
    const t = (1 - 4 * v * (1 - v)) ** 4
    u += 0.024 * t * (1 - 2 * u) ** 5
    v += 0.023 * t * (1 - 2 * u) ** 6 * (1 - 2 * v)
    const x = mix(0.801 + 0.088 * u, 0.581 + 0.32 * u, v) + 0.021 * u * 4 * v * (1 - v)
    const y = mix(0.461 + 0.023 * u, 0.239 - 0.021 * u, v) + 0.004 * 4 * u * (1 - u)
    const z = mix(-2.357 + 0.018 * u, -2.38 + 0.029 * u, v) - 0.013 * 4 * v * (1 - v)
    return [s * x, y, z - d]
  }
  const g = socket(mouth, detailed ? 16 : 7, detailed ? 12 : 4)
  const loop = g.rim
  m.patch('weave', [loop(1, 0), loop(0.976, 0.004), loop(0.919, -0.012), loop(0.788, -0.092)])
  m.patch('trim', [loop(0.788, -0.092), loop(0, -0.121)], black)
  if (detailed) {
    // A second layer of smaller hexagons narrows toward the shoulder.
    // Cut the outer cells to the intake wall and roll each edge back.
    const point = (x, v, d) => {
      const a = mouth(0, v)[0] * s,
        b = mouth(1, v)[0] * s
      return mouth(MathUtils.clamp((x - a) / (b - a), 0.049, 0.987), v, d)
    }
    for (let j = 0; j < 8; j++) {
      const v = 0.081 + j * 0.114
      const left = s * mouth(0, v)[0] - 0.021
      const right = s * mouth(1, v)[0] + 0.016
      for (let i = 0; i < 7; i++) {
        const x = 0.608 + (i + 0.5 * (j % 2)) * 0.051
        if (x < left || x > right) continue
        const p = (u, t, d) => point(x + 0.0255 * u, v + 0.038 * t, d)
        const rim = [
          [-1, j === 7 ? 1.74 : 1],
          [-1, -1],
          [0, -2],
          [1, -1]
        ]
        const cell = rim.map(([u, t]) => [p(u, t, -0.056), p(u, t, -0.031), p(0.865 * u, 0.836 * t, -0.028)])
        m.patch('trim', cell, j % 2 ? 0x30353d : 0x272a32)
      }
    }
    // Low return across the cut cell walls. Its top lies on the
    // last course of the screen and curves into the dark floor.
    const sill = range(10, 0.034, 0.96).map(u => [
      mouth(u, 0.873, -0.066),
      mouth(u, 0.871, -0.026),
      mouth(u, 0.933, -0.011)
    ])
    m.patch('trim', sill, deep)
  } else {
    for (const v of range(3, 0.169, 0.889)) {
      m.patch(
        'trim',
        range(2, 0.05, 0.954).map(u => [
          mouth(u, v - 0.024, -0.043),
          mouth(u, v - 0.018, -0.029),
          mouth(u, v + 0.009, -0.034)
        ]),
        gunmetal
      )
    }
  }
  const vane = range(detailed ? 11 : 5).map(v => {
    const t = 0.708 + 0.137 * smoothstep(v, 0.025, 0.786)
    const d = -0.001 + 0.007 * smoothstep(v, 0, 0.623)
    return [
      mouth(t - 0.144, v, -0.065),
      mouth(t - 0.037, v, d - 0.008),
      mouth(t, v, d),
      mouth(t + 0.034, v, d + 0.001),
      mouth(t + 0.112, v, d - 0.003),
      mouth(t + 0.17, v, -0.064)
    ]
  })
  m.patch(
    'weave',
    vane.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    vane.map(r => r.slice(2, 4)),
    steel
  )
  m.patch(
    'weave',
    vane.map(r => r.slice(3))
  )
  return g
}

function splitter(m, s, detailed, p) {
  // The splitter is a single rolled edge from the centreline to
  // each wheel opening. Round the corner in plan, then cut its depth
  // back as the blade turns under the fender.
  const leading = range(detailed ? 21 : 9, 0, 0.838).map(x => {
    const d = 0.055 + 0.025 * smoothstep(x, 0.291, 0.446) - 0.036 * smoothstep(x, 0.716, 0.949)
    return [x, p(x, 0, d)[2], 0]
  })
  const corner = loft(
    [
      leading.at(-1),
      [0.894, -2.386, 0.186],
      [0.939, -2.365, 0.515],
      [0.967, -2.332, 0.771],
      [0.975, -2.292, 0.894],
      [0.989, -2.211, 0.925],
      [1.033, -2.017, 0.957],
      [1.052, -1.906, 0.992],
      [1.057, -1.842, 1]
    ],
    detailed ? 3 : 1
  )
  const blade = [...leading.slice(0, -1), ...corner].map(([x, z, t]) => {
    const a = (t * Math.PI) / 2
    const at = (k, h) => [s * (x - Math.sin(a) * k), h, z + Math.cos(a) * k]
    const depth = smoothstep(x, 0.812, 0.989)
    const h = 0.016 * (1 - smoothstep(x, 0.329, 0.657)) + 0.009 * depth
    return [
      at(0.093, 0.123),
      at(0.009, 0.094 + h),
      at(0.002, 0.099 + h),
      at(0, 0.134 + h - depth * 0.014),
      at(0.006, 0.141 + h - depth * 0.016),
      at(0.063, 0.156 + 0.014 * depth),
      at(0.109, 0.177 + 0.016 * depth)
    ]
  })
  m.patch(
    'weave',
    blade.map(row => row.slice(0, 4))
  )
  m.patch(
    'trim',
    blade.map(row => row.slice(3, 5)),
    steel
  )
  m.patch(
    'weave',
    blade.map(row => row.slice(4))
  )
  const end = blade.at(-1)
  m.patch('trim', [end, end.map(() => end[0])], deep)
  if (detailed) {
    for (const y of [0.173, 0.253]) {
      const lip = loft(
        [
          [-2.319, 0.917],
          [-2.294, 0.945],
          [-2.254, 0.963],
          [-2.181, 0.987],
          [-2.046, 1.006],
          [-2.007, 1.001]
        ],
        3
      )
      const fold = lip.map(([z, w]) => {
        const t = (z + 2.319) / 0.312
        const at = (x, h) => [s * (w + x), y + 0.038 * t * t + h * (0.7 + 0.32 * t), z]
        return [at(-0.103, 0.029), at(0.008, 0.013), at(0.018, 0.002), at(0.014, -0.007), at(-0.106, -0.022)]
      })
      m.patch(
        'weave',
        fold.map(row => row.slice(0, 3))
      )
      m.patch(
        'weave',
        fold.map(row => row.slice(3))
      )
      m.patch(
        'trim',
        fold.map(row => row.slice(2, 4)),
        steel
      )
      for (const end of [fold[0], fold.at(-1)]) m.patch('trim', [end, end.map(() => end[3])], deep)
    }
  }
}
