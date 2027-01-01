import { socket, sole } from './car-aero-studio.js'
import { loft, range, mix, tau, carbon, deep, black, steel, silver } from './car-curves.js'
import { tailKits } from './aero-layout.js'

// Sweep a bevel around the entire edge of an endplate. Fillets are tangent
// to the adjoining edges. Both sides share the perimeter of the solid.
export function panel(m, at, points, x0, x1, finish, detailed, bevel = true) {
  const p = points.length
  const centre = points.reduce(([z, y], v) => [z + v[0] / p, y + v[1] / p], [0, 0])
  const loop = []
  for (let i = 0; i < p; i++) {
    const [z, y] = points[i]
    const join = dir => {
      const [u, v] = points[(i + dir + p) % p]
      const t = Math.min(0.234, 0.034 / Math.hypot(u - z, v - y))
      return [mix(z, u, t), mix(y, v, t)]
    }
    const a = join(-1),
      b = join(1)
    for (const t of range(m.studio ? 7 : detailed ? 3 : 1)) {
      loop.push([mix(mix(a[0], z, t), mix(z, b[0], t), t), mix(mix(a[1], y, t), mix(y, b[1], t), t)])
    }
  }
  loop.push(loop[0])
  const ring = (x, r) => loop.map(([z, y]) => at(x, mix(y, centre[1], r), mix(z, centre[0], r)))
  const inner = ring(x0, 0.064),
    outer = ring(x1, 0.064)
  const width = x1 - x0
  const wall =
    m.studio && bevel
      ? [
          inner,
          ring(x0 + 0.058 * width, 0.023),
          ring(x0 + 0.19 * width, 0.005),
          ring(x0 + 0.315 * width, 0),
          ring(x1 - 0.315 * width, 0),
          ring(x1 - 0.19 * width, 0.005),
          ring(x1 - 0.058 * width, 0.023),
          outer
        ]
      : bevel
        ? [inner, ring(x0 + width * 0.31, 0), ring(x1 - width * 0.31, 0), outer]
        : [inner, outer]
  if (m.trackSwan && finish === 'paint') return trackPlate(m, wall)
  m.patch(finish, wall, deep)
  for (const [x, edge] of [
    [x0, inner],
    [x1, outer]
  ])
    m.patch(finish, [edge, ring(x, 1)], deep)
}

// Track's shallow diagonal spans only 20 texels on the Swan endplate.
// Cut the rolled rim and both faces at the same two planes so filtering
// never mixes the red ink mask with the black stripe at their boundary.
function trackPlate(m, wall) {
  const along = ([, y, z]) => z + 0.6 * y
  const rails = wall.map(loop => {
    const pieces = [[]]
    for (let i = 1; i < loop.length; i++) {
      const a = loop[i - 1], b = loop[i]
      const u = along(a), v = along(b)
      for (const cut of u < v ? [2.728, 2.925] : [2.925, 2.728]) {
        if ((u - cut) * (v - cut) >= 0) continue
        const seam = a.map((x, k) => mix(x, b[k], (cut - u) / (v - u)))
        pieces.at(-1).push(seam)
        pieces.push([seam])
      }
      pieces.at(-1).push(b)
    }
    const start = pieces.shift()
    pieces.at(-1).push(...start)
    return pieces
  })
  // Starting at the first cut, the four runs go along the bottom, round
  // the tip, across the top and back around the leading corner.
  const zones = (m.platePrint ??= [])
  for (const [runs, u, v] of [
    [[3], 420, 248], // clear over the original paint
    [[0, 2], 35, 67], // dark keyline
    [[1], 500, 344] // custom accent
  ]) {
    for (const i of runs) m.patch('paint', rails.map(row => row[i]))
    for (const end of [rails[0], rails.at(-1)]) {
      const rim = runs.flatMap(i => end[i])
      const centre = rim[0].map((_, k) => rim.reduce((sum, p) => sum + p[k], 0) / rim.length)
      rim.push(rim[0])
      m.patch('paint', [rim, rim.map(() => centre)])
    }
    zones.push([m.batches.get('paint').points.length / 3, u, v])
  }
}

function rivet(m, at, x, y, z, size) {
  const q = range(8, 0, tau)
  const point = (a, r, d) => at(x + d, y + r * size * Math.sin(a), z + r * size * Math.cos(a))
  m.patch(
    'trim',
    q.map(a => [point(a, 1, 0), point(a, 0.83, 0.003), point(a, 0, 0.003)]),
    steel
  )
  m.patch(
    'trim',
    q.map(a => [point(a, 0.56, 0.004), point(a, 0, 0.004)]),
    silver
  )
}

// Fit the gasket to the highest painted triangle at each fastening.
// Sloping pillars, engine covers and roof rails can overlap the deck,
// especially after the trike taper. Preselect the triangles under one
// shoe in chassis space. Both sides use the same mirrored body.
export function seatHeight(deck, frame, from = 0.508, to = 0.634) {
  const p = deck.attributes.position.array
  const index = deck.index.array
  const scale = frame.scale,
    shift = frame.position
  const x0 = from * scale.x,
    x1 = to * scale.x
  const z0 = 1.798 * scale.z + shift.z,
    z1 = 2.156 * scale.z + shift.z
  const faces = []
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    if (
      Math.max(p[a + 2], p[b + 2], p[c + 2]) < z0 ||
      Math.min(p[a + 2], p[b + 2], p[c + 2]) > z1 ||
      Math.max(p[a], p[b], p[c]) < x0 ||
      Math.min(p[a], p[b], p[c]) > x1
    )
      continue
    faces.push(a, b, c)
  }
  return (x, z) => {
    const across = x * scale.x,
      along = z * scale.z + shift.z
    let height = -Infinity
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2]
      const bx = p[b] - p[a],
        bz = p[b + 2] - p[a + 2],
        cx = p[c] - p[a],
        cz = p[c + 2] - p[a + 2]
      const det = bx * cz - bz * cx
      if (Math.abs(det) < 1e-12) continue
      const dx = across - p[a],
        dz = along - p[a + 2]
      const u = (dx * cz - dz * cx) / det,
        v = (dz * bx - dx * bz) / det
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
      height = Math.max(height, p[a + 1] * (1 - u - v) + p[b + 1] * u + p[c + 1] * v)
    }
    if (!Number.isFinite(height)) throw new Error('Wing mounting point outside body')
    return (height - shift.y) / scale.y
  }
}

// Turned socket pins, with a conical washer and recessed six-sided drive.
// The shank goes through the entire adjustment plate.
export function pin(m, p, x, y, z, r, depth) {
  if (m.studio) return socket(m, p, x, y, z, r, depth)
  const q = range(6, 0, tau)
  const rings = q.map(a => {
    const point = (u, d) => p(x + d, y + r * u * Math.sin(a), z + r * u * Math.cos(a))
    return [
      point(0.6, -depth),
      point(0.6, 0),
      point(1, -0.001),
      point(1, 0.004),
      point(0.78, 0.011),
      point(0.36, 0.011),
      point(0.36, 0.006),
      point(0, 0.006)
    ]
  })
  m.patch(
    'trim',
    rings.map(row => row.slice(0, 2)),
    steel
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(1, 4)),
    carbon
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(3, 6)),
    silver
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(5)),
    black
  )
  m.patch(
    'trim',
    q.map(a => [p(x - depth, y + 0.6 * r * Math.sin(a), z + 0.6 * r * Math.cos(a)), p(x - depth, y, z)]),
    steel
  )
}

// A flared shoe follows the local crossfall. The lower return of the
// rubber gasket is buried several millimetres in the boot.
export function shoe(m, p, seat, detailed) {
  const outline = [
    [-0.043, 1.799],
    [0.043, 1.799],
    [0.062, 1.842],
    [0.062, 2.114],
    [0.048, 2.155],
    [-0.048, 2.155],
    [-0.062, 2.114],
    [-0.062, 1.842],
    [-0.043, 1.799]
  ]
  const edge = (m.studio ? sole(outline) : outline).map(([d, z]) => {
    const x = 0.571 + d,
      y = seat(x, z)
    const point = (u, h) => p(0.571 + d * u, y + h, 1.977 + (z - 1.977) * (0.75 + 0.25 * u))
    return [point(1, -0.013), point(1, 0.008), point(0.951, 0.012), point(0.9, 0.025), point(0.84, 0.029)]
  })
  m.patch(
    'trim',
    edge.map(row => (detailed ? row.slice(0, 3) : [row[0], row[2]])),
    black
  )
  m.patch(
    'trim',
    edge.map(row => (detailed ? row.slice(2) : [row[2], row[4]])),
    steel
  )
  const top = edge.map(row => row[4])
  const centre = p(0.571, seat(0.571, 1.977) + 0.031, 1.977)
  m.patch('trim', [top, top.map(() => centre)], carbon)
  if (detailed) {
    const up = (y, x, z) => p(x, y, z)
    for (const z of [1.84, 2.115]) {
      pin(m, up, seat(0.612, z) + 0.029, 0.612, z, 0.013, 0.023)
      if (m.studio) pin(m, up, seat(0.53, z) + 0.029, 0.53, z, 0.013, 0.023)
    }
  }
}

function tower(m, p, seat, detailed) {
  shoe(m, p, seat, detailed)
  for (const [z0, z1, front] of [
    [1.881, 1.871, true],
    [2.065, 2.033, false]
  ]) {
    const base = seat(0.571, z0) + 0.018
    const ribs = range(m.studio ? 18 : detailed ? 7 : 2).map(t => {
      const y = mix(base, 1.524, t)
      const z = mix(z0, z1, t) + (front ? 0.031 : 0.058) * Math.sin(Math.PI * t)
      const x = mix(0.571, 0.784, t) + 0.017 * Math.sin(Math.PI * t)
      const w = 0.013 + 0.011 * (t ** 4 + (1 - t) ** 4)
      const chord = 0.027 + 0.021 * (t ** 4 + (1 - t) ** 4)
      const a = (d, b) => p(x + w * d, y, z + chord * b)
      return detailed
        ? [
            a(-0.42, -1),
            a(0.42, -1),
            a(0.94, -0.8),
            a(1, 0.58),
            a(0.67, 0.98),
            a(0.33, 1),
            a(-0.57, 1),
            a(-1, 0.62),
            a(-0.96, -0.67),
            a(-0.42, -1)
          ]
        : [a(-1, -1), a(1, -1), a(1, 1), a(-1, 1), a(-1, -1)]
    })
    if (detailed) {
      m.patch(
        'trim',
        ribs.map(r => r.slice(0, 3)),
        carbon
      )
      m.patch(
        'weave',
        ribs.map(r => r.slice(2, 4))
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(3, 5)),
        steel
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(4, 7)),
        front ? carbon : 0x73757b
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(6)),
        deep
      )
    } else m.patch('trim', ribs, carbon)
  }
  // One rigid yoke intersects both vanes. The larger forward socket
  // carries the lower blade, the rear pin locates the upper flap.
  const cheek = [
    [1.807, 1.438],
    [1.942, 1.458],
    [2.085, 1.469],
    [2.172, 1.672],
    [2.161, 1.748],
    [2.023, 1.734],
    [1.891, 1.612]
  ]
  panel(m, p, cheek, 0.747, 0.817, 'trim', detailed, detailed)
  if (!detailed) return
  // A rear-facing keeper plate catches the light behind the two
  // pivot points. Its folded edges wrap around the dark yoke.
  const keeper = range(3).map(t => {
    const z = mix(2.103, 2.159, t)
    const y = mix(1.51, 1.64, t)
    return [
      p(0.749, y, z - 0.016),
      p(0.749, y, z + 0.002),
      p(0.756, y, z + 0.008),
      p(0.808, y, z + 0.008),
      p(0.815, y, z + 0.002),
      p(0.815, y, z - 0.016)
    ]
  })
  m.patch('trim', keeper, steel)
  const latch = (z, y, x) => p(x, y, z)
  for (const y of [1.532, 1.618]) rivet(m, latch, 2.11 + (y - 1.51) * 0.431, y, 0.782, 0.012)
  pin(m, p, 0.817, 1.537, 1.924, 0.022, 0.074)
  pin(m, p, 0.817, 1.707, 2.111, 0.022, 0.074)
  for (const z of [2.078, 2.047]) {
    const y = 1.639 - (2.078 - z) * 0.32
    m.patch(
      'trim',
      range(6, 0, tau).map(a => [p(0.818, y + 0.009 * Math.sin(a), z + 0.009 * Math.cos(a)), p(0.818, y, z)]),
      black
    )
  }
}

// Spanwise sweep and rise are common to both foils. At the tip the
// sections extend into one shared endplate. Keep a clear slot between
// pressure surfaces, even at the centre where the driver looks through.
const span = 1.247
function wingSection(t) {
  const end = t ** 2
  return (z, y) => [t * span, y + 0.106 * end, z - 0.103 * end]
}
function blades(m, detailed) {
  // Use a continuous centre station so the reflection does not kink
  // into a V at x=0. Split the normal across the trailing edge.
  const sections = range(m.studio ? 36 : detailed ? 18 : 8, -1, 1).map(wingSection)
  const skin = (profile, finish, dye) =>
    m.patch(
      finish,
      sections.map(at => profile.map(([z, y]) => at(z, y))),
      dye
    )
  const main = [
    [2.149, 1.573],
    [2.104, 1.556],
    [1.979, 1.519],
    [1.856, 1.504],
    [1.793, 1.501],
    [1.768, 1.491],
    [1.766, 1.478],
    [1.779, 1.468],
    [1.825, 1.459],
    [1.908, 1.464],
    [2.011, 1.488],
    [2.117, 1.528],
    [2.151, 1.542]
  ]
  const flap = [
    [2.317, 1.784],
    [2.286, 1.771],
    [2.199, 1.725],
    [2.12, 1.674],
    [2.071, 1.647],
    [2.047, 1.638],
    [2.032, 1.625],
    [2.034, 1.616],
    [2.059, 1.609],
    [2.124, 1.625],
    [2.213, 1.671],
    [2.318, 1.734]
  ]
  const ribs = (profile, finish) => {
    skin(
      m.studio
        ? loft(profile, 3)
        : detailed
          ? profile
          : profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1),
      finish,
      carbon
    )
  }
  ribs(main, detailed ? 'weave' : 'trim')
  skin([main.at(-1), [2.155, 1.55]], 'paint')
  skin([[2.155, 1.55], [2.154, 1.571], main[0]], 'trim', steel)
  ribs(flap, 'paint')
  skin([flap.at(-1), [2.327, 1.741], [2.326, 1.775]], 'trim', deep)
  skin([[2.326, 1.775], [2.326, 1.781], flap[0]], 'trim', steel)
  const brake = range(detailed ? 6 : 4, -1 / 3, 1 / 3).map(t => {
    const at = wingSection(t)
    return [at(2.326, 1.74), at(2.33, 1.748), at(2.332, 1.757), at(2.331, 1.767), at(2.325, 1.775)]
  })
  m.patch('lamp', brake)
}

function sidePlate(m, p, detailed) {
  const edge = [
    [1.556, 1.589],
    [1.69, 1.494],
    [1.969, 1.49],
    [2.155, 1.558],
    [2.29, 1.863],
    [2.27, 1.956],
    [2.051, 1.925],
    [1.767, 1.78]
  ]
  const x = span + 0.022
  panel(m, p, edge, span - 0.009, x, detailed ? 'weave' : 'trim', detailed, detailed)
  // Follow the angled upper edge with a tapered strip of bodywork.
  const band = [
    [1.644, 1.633, 1.598],
    [1.775, 1.74, 1.666],
    [2.052, 1.879, 1.837],
    [2.219, 1.91, 1.889]
  ]
  m.patch(
    'paint',
    band.map(([z, high, low]) => [p(x + 0.002, high, z), p(x + 0.002, low, z)])
  )
  m.patch('paint', [
    [p(x + 0.002, 1.545, 1.712), p(x + 0.002, 1.536, 1.759)],
    [p(x + 0.002, 1.553, 1.88), p(x + 0.002, 1.539, 1.94)],
    [p(x + 0.002, 1.691, 2.121), p(x + 0.002, 1.644, 2.136)]
  ])
  if (detailed) {
    pin(m, p, x, 1.603, 1.875, 0.023, 0.056)
    pin(m, p, x, 1.812, 2.115, 0.023, 0.058)
  }
}

export function skyWing(m, detailed, deck, frame) {
  const seat = seatHeight(deck, frame)
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    tower(m, p, seat, detailed)
    sidePlate(m, p, detailed)
  }
  blades(m, detailed)
}

// Sport and Sky both have painted strips outboard of the blade tips.
export function wingGeometry(m, aero) {
  const parts = m.geometry()
  if (m.platePrint) {
    // Keep the paint grain at body scale. Skew each island along the
    // existing Track stripe, leaving a gutter for the lower mip levels.
    const { position, uv } = parts.get('paint').attributes
    let i = 0
    for (const [end, u, v] of m.platePrint) {
      for (; i < end; i++) {
        const x = position.getX(i), y = position.getY(i) - 1.4
        const a = 256 * (position.getZ(i) - 2 - 0.18 * y)
        const b = 160 * (Math.abs(x) - 1.174 + 0.237 * y)
        uv.setXY(i, 0.5 + (u + a) / 1280, 0.5 - Math.sign(x) * (v - 0.2 * a + b) / 1024)
      }
    }
    return parts
  }
  if (tailKits[aero]) {
    // Keep stripes centred on the body. Unroll the outside pillars in
    // opposite directions, and bias tall trailing faces forward a little
    // so the drag shelf still falls within the printed sheet.
    const { position, uv } = parts.get('paint').attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      const side = Math.sign(x) * Math.min(1, x * x * 1.3)
      const span = x + side * 0.237 * (y - 1)
      // The Sprint blade and endplates share the solid accent area of
      // the rear quarter (rows 350–470 of the 512px mirrored sheet).
      const v = m.sprintSwan ? 0.1 - span * 0.044 : 0.5 - span / 4
      uv.setXY(i, 0.5 + (z - 0.18 * (y - 0.84)) / 5, v)
    }
    return parts
  }
  if (aero !== 'wing' && (aero !== 'sport' || m.modelId === 'pursuit')) return parts
  const big = m.modelId === 'flow'
  const width = aero === 'wing' ? span : 0.981 * (big ? 1.13 : 1)
  const top = aero === 'wing' ? 1.95 : 1.288 + (big ? 0.207 : 0)
  // Unroll the painted endplates in YZ. A top-down projection on
  // vertical stripe faces collapses both the wrap and flake normals.
  const { uv, position } = parts.get('paint').attributes
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i)
    if (Math.abs(x) > width + 0.01) uv.setY(i, 0.5 - (Math.sign(x) * (width + top - position.getY(i))) / 4)
  }
  return parts
}
