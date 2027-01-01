// Falco S. A V10 under a continuous glazed spine, with polished air
// intakes arcing from the roof rails into the exposed carbon lower body.
import {
  profile,
  range,
  mix,
  section,
  doorPoint,
  deckRail,
  carbon,
  deep,
  black,
  steel,
  loft
} from './car-curves.js'
import { windscreenTrim, interior } from './car-interior.js'
import { roof, panels, point, bend, blend, fan, shift, upper } from './car-pursuit-panels.js'
import { engine } from './car-pursuit-hatch.js'
import { back, apron, outlet } from './car-pursuit-tail.js'
import { face } from './car-pursuit-face.js'
import { forged, kit } from './car-pursuit-aero.js'

const { sin, cos, PI, abs } = Math

function capsule(m, s, fine) {
  const front = -0.199,
    end = 0.322

  function cross(z) {
    const p = (x, y) => [s * x, y, z]
    const [h, w, b, l] = profile(roof, z)
    const d = Math.max(0.011, (h - l) * 0.126)
    const x = Math.min(w + 0.101, b - 0.039)
    const y = Math.max(l - 0.011, h - 1.927 * d)
    return [
      p(0, h),
      p(w * 0.516, h - d * 0.131),
      p(w * 0.811, h - d * 0.47),
      p(w, h - d),
      p(w + 0.027, h - d * 1.133),
      p(w + 0.057, h - d * 1.482),
      p(x, y),
      p(b, l - 0.021)
    ]
  }
  if (s > 0) interior(m, roof, front, fine)
  const screen = range(fine ? 18 : 7, -1.177, front).map(cross)
  const top = range(fine ? 9 : 5, front, end).map(cross)
  const frame = screen.slice(0, -1).concat(top)
  const glaze = row => loft(row.slice(0, 4), fine ? 3 : 1)
  windscreenTrim(m, s, screen, cross, front, fine)
  m.patch('canopy', screen.map(glaze))
  m.patch('glass', top.map(glaze))
  m.patch(
    'trim',
    glaze(screen[0]).map(a => {
      const d = 0.062 - 0.048 * abs(a[0]) ** 2
      return [
        upper(s, abs(a[0]), a[2] - d, fine, -0.016),
        upper(s, abs(a[0]), a[2] - d + 0.009, fine, 0.007),
        a
      ]
    }),
    deep
  )
  m.patch(
    'paint',
    frame.map(r => loft(r.slice(3, 7), fine ? 2 : 1)),
    carbon,
    true
  )
  const pane = (row, t, h = 0) => {
    const a = row[6],
      b = row[7]
    const c = blend(a, b, t)
    c[0] += s * (Math.max(0, a[1] - b[1]) * 0.036 * sin(PI * t) + h)
    return c
  }
  const windows = frame.filter(r => r[0][2] > -1.127)
  m.patch(
    'canopy',
    windows.map(row => range(fine ? 4 : 2).map(t => pane(row, t)))
  )
  m.patch(
    'trim',
    windows.map(row => [pane(row, 0, 0.008), pane(row, 0.039, 0.008)]),
    black
  )
  m.patch(
    'trim',
    windows.map(row => [pane(row, 0.936, 0.007), pane(row, 1, 0.008), pane(row, 1.064, 0.002)]),
    deep
  )
  m.patch(
    'trim',
    windows.map(row => [pane(row, 0.954, 0.009), pane(row, 0.97, 0.009)]),
    steel
  )
  // The fixed glass ends against the lower tip of the rolled rail.
  m.patch(
    'trim',
    range(fine ? 4 : 2, 0.307, end).map(z => range(fine ? 4 : 2).map(t => pane(cross(z), t, 0.009))),
    black
  )
  m.patch(
    'trim',
    frame.map(r => [r[3], shift(blend(r[3], r[4], 0.346), 0, 0.002, 0)]),
    black
  )
  const base = frame.slice(0, screen.length - 2)
  m.patch(
    'trim',
    base.map(r => [pane(r, 0.94, -0.005), shift(pane(r, 1, -0.043), 0, -0.056, 0)]),
    deep
  )
  if (!fine) return
  for (const z of [front, end]) {
    const line = glaze(cross(z))
    m.patch(
      'trim',
      [line.map(a => shift(a, 0, 0.004, 0)), line.map(a => shift(a, 0, 0.004, z === end ? -0.008 : 0.008))],
      black
    )
  }
  const x = range(6, -1.165, -0.981)
  m.patch(
    'trim',
    x.map(z => {
      const r = cross(z)
      return [r[5], r[6], r[7], upper(s, abs(r[7][0]), z, fine, 0.004)]
    }),
    deep
  )
  // A short seam at the lower corner marks the triangular front pane.
  m.patch(
    'trim',
    range(8).map(t => {
      const z = mix(-0.893, -0.72, t)
      return [pane(cross(z), t, 0.008), pane(cross(z + 0.013), t, 0.01)]
    }),
    black
  )
}

function mirror(m, s, fine) {
  const p = point(s)
  const base = loft(
    [
      [0.785, 0.839, -0.641],
      [0.858, 0.868, -0.654],
      [0.952, 0.896, -0.674],
      [0.985, 0.909, -0.676],
      [1.029, 0.93, -0.664]
    ],
    fine ? 3 : 1
  )
  const bracket = base.map(([x, y, z]) => [
    p(x, y - 0.019, z - 0.027),
    p(x, y, z - 0.034),
    p(x, y + 0.027, z - 0.009),
    p(x, y + 0.014, z + 0.031),
    p(x, y - 0.019, z + 0.026),
    p(x, y - 0.019, z - 0.027)
  ])
  m.patch('trim', bracket, deep)
  const shell = range(fine ? 17 : 7).map(u => {
    const t = 0.5 - 0.5 * cos(PI * u)
    const x = 0.947 + 0.223 * t
    const y = 0.936 + 0.035 * t
    const z = -0.686 - 0.018 * t + 0.031 * t * t
    const scale = 0.066 + 0.952 * abs(sin(PI * u)) ** 0.739
    const at = (h, d) => p(x, y + scale * h, z + d * scale)
    return [
      at(-0.022, 0.071),
      at(-0.043, 0.053),
      at(-0.051, -0.009),
      at(-0.036, -0.066),
      at(-0.007, -0.093),
      at(0.017, -0.089),
      at(0.043, -0.071),
      at(0.059, -0.032),
      at(0.062, 0.013),
      at(0.059, 0.044),
      at(0.051, 0.063),
      at(0.036, 0.076),
      at(0.018, 0.072),
      at(-0.004, 0.071),
      at(-0.022, 0.071)
    ]
  })
  m.patch(
    'trim',
    shell.map(r => r.slice(0, 5)),
    deep
  )
  m.patch(
    'paint',
    shell.map(r => r.slice(4, 11)),
    carbon,
    true
  )
  m.patch(
    'trim',
    shell.map(r => r.slice(10, 12)),
    black
  )
  m.patch(
    'trim',
    shell.map(r => r.slice(11)),
    0x91a1b2
  )
  for (const a of [shell[0], shell.at(-1)]) fan(m, 'trim', a, a[3], carbon)
  if (fine)
    m.patch(
      'light',
      shell.slice(5, -2).map(r => [shift(r[4], 0, 0.003, -0.002), shift(r[4], 0, 0.01, -0.002)])
    )
}

// A rolled aluminium rail follows the roof return, turns over the
// forward face of the haunch and comes back level with the sill. The
// inner wall through the arc is also the air feed behind the door.
function cove(m, s, fine) {
  const p = point(s)
  // Exterior edge, half width in elevation. The upper and lower edges
  // of the strip share a tangent even where it sweeps over the fender.
  const arc = loft(
    [
      [0.757, 0.826, -1.042, 0.004],
      [0.744, 0.863, -0.966, 0.006],
      [0.733, 0.915, -0.828, 0.009],
      [0.72, 0.961, -0.704, 0.011],
      [0.697, 1.018, -0.566, 0.012],
      [0.663, 1.082, -0.411, 0.014],
      [0.616, 1.146, -0.192, 0.016],
      [0.581, 1.178, 0.058, 0.017],
      [0.57, 1.177, 0.292, 0.019],
      [0.606, 1.162, 0.491, 0.021],
      [0.673, 1.126, 0.63, 0.023],
      [0.743, 1.073, 0.699, 0.024],
      [0.808, 1.013, 0.71, 0.024],
      [0.872, 0.955, 0.687, 0.024],
      [0.962, 0.911, 0.654, 0.025],
      [1.033, 0.86, 0.622, 0.026],
      [1.056, 0.799, 0.589, 0.029],
      [1.057, 0.728, 0.549, 0.031],
      [1.035, 0.638, 0.484, 0.029],
      [1.003, 0.544, 0.394, 0.027],
      [0.975, 0.455, 0.273, 0.026],
      [0.954, 0.393, 0.148, 0.022],
      [0.936, 0.353, -0.02, 0.018],
      [0.923, 0.326, -0.234, 0.015],
      [0.947, 0.313, -0.53, 0.013],
      [0.975, 0.301, -0.765, 0.011],
      [1.002, 0.286, -0.962, 0.007]
    ],
    fine ? 4 : 1
  )
  const sections = arc.map(([x, y, z, r], i) => {
    const a = arc[Math.max(0, i - 1)],
      b = arc[Math.min(arc.length - 1, i + 1)]
    const ny = b[2] - a[2],
      nz = a[1] - b[1],
      len = Math.hypot(ny, nz)
    const up = Math.max((1 - bend(z, 0.318, 0.63)) * bend(y, 0.5, 0.704), bend(y, 0.851, 1.177))
    const sink = 1 - 0.843 * up
    const at = (k, d, h = 0) =>
      p(
        x + d * (1 - 0.62 * up) - k * r * 0.71 * up,
        y + (ny / len) * k * r * (1 - 0.33 * up) + d * up + h,
        z + (nz / len) * k * r
      )
    return [
      at(1.27, -0.142 * sink, -0.004 * up),
      at(1.144, -0.005),
      at(0.94, 0),
      at(0.62, 0.005),
      at(-0.29, 0.006),
      at(-0.88, 0.002),
      at(-1, -0.002),
      at(-1.224, -0.006),
      at(-1.11, -0.139 * sink, -0.004 * up)
    ]
  })
  const strip = (a, b) => sections.map(r => r.slice(a, b + 1))
  m.patch('trim', strip(0, 2), deep)
  m.patch('trim', strip(2, 6), 0xcbd3d7)
  m.patch('trim', strip(6, 8), black)

  // The lower half of the return folds back into the sill.
  const pads = sections
    .filter(r => r[4][1] < 0.442)
    .map(r => {
      const [, y, z] = r[0]
      const at = (h, dx) => p(abs(r[2][0]) + dx - Math.max(0, z) * 0.13, y + h, z)
      return [r[1], at(-0.026, -0.011), at(-0.044, -0.031), at(-0.059, -0.124)]
    })
  m.patch('weave', pads)
  // A flush curved pressure duct, tapering to a slit at the shoulder.
  const mouth = loft(
    [
      // z, top, bottom, outer lip, inner edge
      [0.154, 0.372, 0.342, 0.899, 0.859],
      [0.223, 0.403, 0.318, 0.927, 0.896],
      [0.311, 0.456, 0.307, 0.942, 0.909],
      [0.414, 0.558, 0.322, 0.966, 0.922],
      [0.51, 0.674, 0.353, 1.003, 0.934],
      [0.583, 0.8, 0.392, 1.042, 0.952],
      [0.631, 0.784, 0.43, 1.058, 0.962],
      [0.673, 0.734, 0.462, 1.062, 0.974],
      [0.71, 0.662, 0.502, 1.048, 0.985],
      [0.727, 0.599, 0.552, 1.019, 0.997]
    ],
    fine ? 3 : 1
  ).map(([z, t, b, x0, x1]) => {
    const at = (u, d) => p(mix(x0, x1, u) + d, mix(t, b, u), z)
    return [
      at(-0.075, -0.134),
      at(0.007, 0),
      at(0.048, -0.006),
      at(0.328, -0.022),
      at(0.712, -0.029),
      at(0.943, -0.013),
      at(1, 0.008),
      at(1.062, -0.102)
    ]
  })
  m.patch(
    'weave',
    mouth.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    mouth.map(r => r.slice(2, 6)),
    black
  )
  m.patch(
    'weave',
    mouth.map(r => r.slice(5))
  )
  for (const a of [mouth[0], mouth.at(-1)]) fan(m, 'trim', a, a[4], deep)
  if (fine) {
    for (let i = 0; i <= 6; i++) {
      const r = mouth[mouth.length - 9 + i]
      const row = range(6, 0.05, 0.923).map(t => {
        const a = blend(r[2], r[5], t)
        const j = 0.007 * sin(PI * t)
        return [
          shift(a, -s * 0.058, 0, -0.006),
          shift(a, s * j, 0, -0.003),
          shift(a, s * (j + 0.002), 0, 0.001),
          shift(a, -s * 0.038, 0, 0.006)
        ]
      })
      m.patch('trim', row, carbon)
    }
  }
}

// Keep the carbon below the intake and down by the diffuser. Vertex
// colour shades the print as well as the clear coat, so leave the tops
// of the haunches and the lip above the tail lights in the team colours.
function contrast(m, s, strip) {
  const { points, colors, lofts } = m.batches.get('paint')
  const start = lofts.find(l => l.deck === s).offset * 3
  for (let i = start; i < points.length; i += 3) {
    const y = points[i + 1],
      z = points[i + 2]
    if (z < -0.985) continue
    const threshold = 0.087 + 0.565 * bend(y, 0.305, 0.872)
    const line = 0.71 + 0.077 * bend(z, 0.61, 1.33) - 0.094 * bend(z, 1.69, 2.27)
    const quarter = bend(z, threshold - 0.087, threshold + 0.066) * (1 - bend(y, line - 0.039, line + 0.02))
    const foot = bend(z, -1, -0.912) * (1 - bend(y, 0.278, 0.357 + 0.019 * z))
    // Echo the primary colour around the lower edge of the radiator
    // so it is visible in the chase camera with a clean deck.
    const band = i >= strip.first && i < strip.end ? 1 - bend(abs(points[i]), 0.789, 0.956) : 0
    const dark = Math.max(foot, quarter) * (1 - 0.96 * band)
    colors[i] *= 1 - 0.987 * dark
    colors[i + 1] *= 1 - 0.979 * dark
    colors[i + 2] *= 1 - 0.955 * dark
  }
}

function waist(m, s, fine) {
  const p = point(s)
  const skin = (z, v, d = 0) => doorPoint(section(z, s, panels, m.trike), v, d)
  const footpath = range(fine ? 20 : 8, -0.983, 0.984)
  if (m.trike) footpath.push(1.023, 1.067, 1.105)
  const skirt = footpath.map(z => {
    const x = profile(panels, z)[0]
    const rise = bend(z, 0.017, 0.834)
    const cut = m.trike ? bend(z, 0.882, 1.105) : 0
    const at = (d, y) => p(x + d - 0.127 * cut, y + 0.06 * cut, z)
    return [
      skin(z, 0.838 - 0.112 * rise, -0.002 - 0.044 * cut),
      skin(z, 0.873 - 0.113 * rise, 0.022 - 0.062 * cut),
      at(-0.056, 0.183 + 0.04 * rise),
      at(0.006, 0.149 + 0.021 * rise),
      at(0.026, 0.152 + 0.029 * rise),
      at(0.025, 0.115 + 0.017 * rise),
      at(-0.159, 0.125)
    ]
  })
  m.patch(
    'paint',
    skirt.map(r => r.slice(0, 3))
  )
  m.patch(
    'weave',
    skirt.map(r => r.slice(2))
  )
  m.patch(
    'trim',
    skirt.map(r => [shift(r[4], s * 0.002, 0, 0), shift(r[4], s * 0.002, -0.006, 0)]),
    steel
  )
  for (const end of [skirt[0], skirt.at(-1)]) fan(m, 'trim', end, end[3], deep)
  cove(m, s, fine)
  // Return the arch liner across the open ends of both skirts.
  for (const dir of [-1, 1]) {
    if (m.trike && dir === 1) continue
    const rows = range(fine ? 4 : 2).map(t => {
      const z = dir * (0.903 + 0.132 * t)
      const x = profile(panels, z)[0]
      const at = (dx, y) => p(x + dx, y, z)
      return [
        at(-0.163, 0.137),
        at(-0.015, 0.119),
        at(0.024 - 0.013 * t, 0.136),
        at(0.027 - 0.012 * t, 0.172 + 0.041 * t),
        at(-0.085, 0.266)
      ]
    })
    m.patch('weave', rows)
    fan(m, 'trim', rows.at(-1), rows.at(-1)[1], deep)
  }
  if (fine) {
    const seams = [
      [-0.806, [-0.834, 0], [-0.879, 0.226], [-0.896, 0.673], [-0.876, 0.798], [-0.722, 0.838]],
      [0.315, [0.301, 0], [0.207, 0.308], [0.153, 0.593], [0.13, 0.716], [0.092, 0.763]]
    ]
    for (const [z0, ...shape] of seams) {
      const z1 = shape[0][0]
      const upperLine = range(11).map((t, i) => {
        const z = mix(z0, z1, t)
        const point = dz => {
          const edge = deckRail(section(z + dz, s, panels), true)
          const a = edge.at(i - 12)
          return shift(a, s * (0.003 + 0.003 * t), 0.006 - 0.004 * t, 0)
        }
        return [point(0), point(0.009)]
      })
      const lowerLine = loft(shape, 6)
        .slice(1)
        .map(([z, v]) => [skin(z, v, 0.006), skin(z + 0.009, v, 0.006)])
      m.patch('trim', upperLine.concat(lowerLine), black)
    }
    const handle = range(8, -0.153, 0.053).map(z => {
      const u = 0.009 + 0.032 * abs(sin(((z + 0.153) / 0.206) * PI)) ** 0.446
      const at = (d, h) => skin(z, 0.067 + u * d * 0.862, h)
      return [
        at(-1, -0.004),
        at(-0.982, 0.006),
        at(-0.616, 0.011),
        at(0.166, 0.013),
        at(0.687, 0.008),
        at(1, -0.003)
      ]
    })
    m.patch('trim', handle, black)
    m.patch(
      'trim',
      handle.slice(2, -1).map(r => [shift(r[2], 0.002 * s, 0, 0), shift(r[3], s * 0.001, 0, 0)]),
      steel
    )
  }
}

function quarter(m, s, fine) {
  const skin = (z, y, d) => {
    const row = section(z, s, panels, m.trike)
    return doorPoint(row, (row.h - y) / (row.h - row.bottom), d)
  }
  // The single rear wheel frees the side of the body for a longer,
  // boattail pressure relief. It rises with the shortened rear assembly.
  if (!m.trike) return
  const stations = loft(
    [
      [1.047, 0.247, 0.222],
      [1.187, 0.326, 0.224],
      [1.451, 0.474, 0.302],
      [1.734, 0.566, 0.446],
      [1.867, 0.554, 0.518]
    ],
    fine ? 3 : 1
  )
  const slot = stations.map(([z, h, l]) => {
    const at = (v, d) => skin(z, mix(h, l, v), d)
    return [
      at(-0.11, -0.012),
      at(-0.034, 0.012),
      at(0.023, 0.019),
      at(0.1, 0.009),
      at(0.894, 0.008),
      at(1, 0.018),
      at(1.092, -0.009)
    ]
  })
  m.patch(
    'paint',
    slot.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    slot.map(r => r.slice(2, 6)),
    black
  )
  m.patch(
    'weave',
    slot.map(r => r.slice(5))
  )
  for (const r of [slot[0], slot.at(-1)]) fan(m, 'trim', r, r[3], deep)
  if (fine) {
    const rail = slot.map(r => [shift(r[2], s * 0.003, 0.001, 0), shift(r[2], s * 0.003, -0.009, 0)])
    m.patch('trim', rail, steel)
    for (const z of [1.249, 1.348, 1.447, 1.546, 1.645]) {
      const web = range(4).map(t => {
        const u = z + 0.093 * t
        const [h, l] = profile(stations, u)
        const y = mix(l, h, t)
        return [
          skin(u, y, 0.004),
          skin(u + 0.018, y, 0.024),
          skin(u + 0.032, y, 0.026),
          skin(u + 0.058, y, 0.004)
        ]
      })
      m.patch('weave', web)
    }
  }
}

function body(m, s, fine, skin) {
  capsule(m, s, fine)
  engine(m, s, fine)
  mirror(m, s, fine)
  waist(m, s, fine)
  quarter(m, s, fine)
  face(m, s, fine, skin[0])
  const strip = back(m, s, fine, skin.at(-1))
  contrast(m, s, strip)
}

export const pursuit = {
  profile: panels,
  roof,
  square: true,
  apron,
  bow: 0.333,
  stern: 0.213,
  stripes: [[0.011, 0.018]],
  // Keep both ends of the print between the rising side blade and the handle.
  printCenter: -0.42,
  printHeight: 0.508,
  printWidth: 0.748,
  printDepth: 0.266,
  decal: 'none',
  spokes: forged,
  trikeSpan: 0.66,
  shadowWing: { sport: [1.211, 0.984, 0.239], fin: [1.537, 1.013, 0.232] },
  outlet,
  body,
  aero: kit
}
