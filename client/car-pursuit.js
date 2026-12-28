// Falco S. A low mid-engined pursuit car with a steeply tapered lift
// glass, split side ducts, and an integrated sweep of red and blue.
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
  loft,
  tau
} from './car-curves.js'
import { windscreenTrim, interior } from './car-interior.js'
import { roof, panels, point, bend, blend, fan, shift, upper } from './car-pursuit-panels.js'
import { engine } from './car-pursuit-hatch.js'
import { back, apron, outlet } from './car-pursuit-tail.js'
import { face } from './car-pursuit-face.js'
import { forged, kit } from './car-pursuit-aero.js'

const { sin, cos, PI, abs } = Math

function capsule(m, s, fine) {
  const front = -0.331,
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
  const screen = range(fine ? 18 : 7, -1.31, front).map(cross)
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
  // The fixed quarter window ends at the inlet above the sills.
  m.patch(
    'trim',
    range(fine ? 5 : 2, 0.23, end).map(z => range(fine ? 5 : 2).map(t => pane(cross(z), t, 0.009))),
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

function beacon(m, s, fine) {
  const p = point(s)
  const line = (t, y, z) => {
    const r = t * t
    return p(0.51 * t, 1.217 + y - 0.083 * r + 0.012 * t ** 9, 0.018 + z + 0.113 * r)
  }
  const shell = range(fine ? 14 : 6).map(t => {
    const taper = bend(t, 0.862, 1)
    const edge = (y, z) => line(t, y * (1 - 0.473 * taper) - 0.007 * taper, z * (1 - 0.668 * taper))
    return [
      edge(-0.019, -0.103),
      edge(0.027, -0.083),
      edge(0.05, -0.067),
      edge(0.06, -0.034),
      edge(0.07, 0.038),
      edge(0.056, 0.074),
      edge(0.014, 0.092),
      edge(-0.024, 0.116),
      edge(-0.041, 0.079),
      edge(-0.013, -0.091)
    ]
  })
  m.patch('weave', shell)
  fan(m, 'trim', shell.at(-1), shell.at(-1)[3], deep)
  // Two optical banks face forward and back under the same swept visor.
  for (const face of [-1, 1]) {
    const a = (x, y, z) => line(x, y, 0.006 + face * z)
    for (const t of range(fine ? 6 : 2, fine ? 0.098 : 0.164, 0.824)) {
      const w = fine ? 0.102 : 0.248
      const rows = [0, 0.119, 0.88, 1].map(v => {
        const x = t + w * (v - 0.5)
        const d = v === 0 || v === 1 ? 0.006 : 0
        return [
          a(x, 0.012 + d, 0.082),
          a(x, 0.018 + d, 0.091),
          a(x, 0.039 - d, 0.089),
          a(x, 0.045 - d, 0.073)
        ]
      })
      m.patch(s < 0 ? 'lamp' : 'blue', rows)
      if (fine) {
        m.patch(
          'trim',
          rows.map(r => [r[0], shift(r[0], 0, -0.004, 0.002 * face)]),
          steel
        )
      }
    }
  }
  if (fine) {
    const cap = range(8, 0.013, 0.952).map(t => [line(t, 0.062, -0.034), line(t, 0.071, 0.033)])
    m.patch('paint', cap)
  }
}

function mirror(m, s, fine) {
  const p = point(s)
  const base = loft(
    [
      [0.739, 0.743, -0.657],
      [0.839, 0.761, -0.667],
      [0.957, 0.819, -0.683],
      [1.029, 0.871, -0.672],
      [1.064, 0.901, -0.652]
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
  const shell = range(fine ? 11 : 5).map(t => {
    const x = 0.968 + 0.257 * t
    const y = 0.892 + 0.043 * t
    const z = -0.686 - 0.018 * t + 0.031 * t * t
    const scale = 0.352 + 0.664 * Math.abs(Math.sin(PI * t)) ** 0.48
    const at = (h, d) => p(x, y + scale * h, z + d * scale)
    return [
      at(-0.023, 0.071),
      at(-0.043, 0.053),
      at(-0.047, -0.009),
      at(-0.007, -0.093),
      at(0.017, -0.089),
      at(0.054, -0.042),
      at(0.064, 0.014),
      at(0.051, 0.063),
      at(0.036, 0.076),
      at(0.02, 0.078),
      at(-0.023, 0.071)
    ]
  })
  m.patch(
    'trim',
    shell.map(r => r.slice(0, 4)),
    deep
  )
  m.patch(
    'paint',
    shell.map(r => r.slice(3, 8))
  )
  m.patch(
    'trim',
    shell.map(r => r.slice(7, 9)),
    black
  )
  m.patch(
    'trim',
    shell.map(r => r.slice(8)),
    0x91a1b2
  )
  for (const a of [shell[0], shell.at(-1)]) fan(m, 'trim', a, a[3], carbon)
  if (fine)
    m.patch(
      'light',
      shell.slice(4, -1).map(r => [shift(r[3], 0, 0.006, -0.002), shift(r[3], 0, 0.012, -0.002)])
    )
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
  // Two pressure rails cut the flank diagonally, with a tapered
  // throat between the door tip and the front of the wheelhouse.
  const duct = [
    [0.203, 0.61, 0.641, 0.004],
    [0.251, 0.53, 0.692, 0.018],
    [0.387, 0.323, 0.731, 0.031],
    [0.63, 0.099, 0.749, 0.051],
    [0.792, 0.008, 0.746, 0.076],
    [0.87, -0.018, 0.687, 0.08],
    [0.896, 0.016, 0.649, 0.073],
    [0.915, 0.068, 0.569, 0.062],
    [0.927, 0.162, 0.43, 0.051]
  ]
  const surround = loft(duct, fine ? 3 : 1).map(([z, t, l, d]) => {
    // The four-step traffic door cuts a straighter chord across the
    // scallop. Lift the dark throat clear of that chord at its tip.
    const tip = 1 - bend(z, 0.264, 0.515)
    const gap = fine ? 0.003 * tip : 0.015 * (1 - bend(z, 0.793, 0.899))
    const upper = skin(z, t, 0.006 + d + gap)
    const low = skin(z, l, 0.009 + d * 0.483 + gap)
    const edge = (u, k) => skin(z, mix(t, l, u), d * k + gap)
    return [
      skin(z, t - 0.061, -0.021),
      skin(z, t - 0.026, 0.022),
      upper,
      edge(0.057, 0.676),
      edge(0.462, 0.234),
      edge(0.912, 0.226),
      low,
      skin(z, l + 0.024, 0.017),
      skin(z, l + 0.048, -0.016)
    ]
  })
  m.patch(
    'weave',
    surround.map(r => r.slice(2, 4))
  )
  m.patch(
    'trim',
    surround.map(r => r.slice(3, 6)),
    black
  )
  m.patch(
    'weave',
    surround.map(r => r.slice(5, 7))
  )
  fan(m, 'trim', surround[0], surround[0][4], deep)
  // The trailing lip wraps across the whole duct to meet the upper
  // and lower rails. A point fan would leave triangular dark gaps when
  // looking forward along the body from the rear wheel.
  const back = surround.at(-1)
  const rim = range(fine ? 9 : 3).map(t => {
    const v = mix(0.162, 0.43, t)
    const d = 0.044 + 0.012 * cos(t * PI)
    const k = sin(PI * t)
    return [
      skin(0.911, v, 0.013),
      skin(0.927, v, 0.021),
      skin(0.931 + 0.006 * k, v, d),
      skin(0.943 + 0.007 * k, v, d - 0.017),
      skin(0.971 + 0.019 * k, v, -0.011)
    ]
  })
  m.patch(
    'weave',
    rim.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    [
      [back[3], back[4], back[5]],
      [rim[0][1], rim[Math.floor(rim.length * 0.5)][1], rim.at(-1)[1]]
    ],
    black
  )
  // Weld the upper and lower rails into a single U-shaped return. A
  // separate corner patch gives the lip a harsh highlight at the join.
  const roll = (start, end) => {
    const rings = [...start.slice(-2), ...end.slice(0, 2)]
    const n = fine ? 5 : 2
    const profiles = rings[0].map((_, i) =>
      loft(
        rings.map(row => row[i]),
        n
      )
    )
    return range(n)
      .slice(1, -1)
      .map((_, j) => profiles.map(p => p[n + 1 + j]))
  }
  const top = surround.map(r => [r[2], r[1], r[0]])
  const turn = rim.map(r => r.slice(2))
  const base = surround.map(r => r.slice(6)).reverse()
  m.patch('paint', [...top, ...roll(top, turn), ...turn, ...roll(turn, base), ...base])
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
  // A single strake stays visible on the distant body.
  const blade = surround.slice(fine ? 2 : 1, fine ? -2 : -1).map((r, j, all) => {
    const t = j / (all.length - 1)
    const u = 0.178 + 0.359 * t
    const a = blend(r[3], r[5], u)
    const x = 0.033 * Math.sin(t * PI * 0.942)
    return [
      shift(a, -s * 0.027, 0.012, 0),
      shift(a, s * x, 0.003, 0),
      shift(a, s * (x + 0.002), -0.006, 0),
      shift(a, -s * 0.028, -0.021, 0)
    ]
  })
  m.patch('trim', fine ? blade : blade.map(r => r.slice(1, 3)), fine ? black : carbon)
  if (fine)
    m.patch(
      'trim',
      blade.map(r => [shift(r[1], s * 0.002, 0.001, 0), shift(r[2], s * 0.002, 0.003, 0)]),
      carbon
    )
  if (fine) {
    for (let k = 0; k < 6; k++) {
      const z = 0.623 + 0.046 * k
      const t = bend(z, 0.65, 0.864)
      const strut = range(4).map(u => {
        const v = mix(0.128 - 0.104 * t, 0.722, u)
        const x = 0.024 + 0.013 * t
        const d = z - 0.027 * u
        return [
          skin(d, v, x * 0.141),
          skin(d + 0.006, v, x),
          skin(d + 0.012, v, x + 0.003),
          skin(d + 0.023, v, x * 0.224)
        ]
      })
      m.patch('trim', strut, deep)
    }
    const seams = [
      [-0.806, [-0.834, 0], [-0.879, 0.226], [-0.896, 0.673], [-0.876, 0.798], [-0.722, 0.838]],
      [0.401, [0.37, 0], [0.25, 0.287], [0.182, 0.611], [0.172, 0.812], [0.331, 0.834]]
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
      const u = 0.013 + 0.049 * abs(sin(((z + 0.153) / 0.206) * PI)) ** 0.446
      const at = (d, h) => skin(z, 0.073 + u * d * 0.862, h)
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
  if (fine && s < 0) {
    // A flush, hinged fuel flap. A dark seal and bright cut edge catch
    // the workshop strip lights without replacing the underlying paint.
    const y = m.trike ? 0.687 : 0.608
    const ring = (r, h) => range(24, 0, tau).map(a => skin(1.934 + r * cos(a), y + r * sin(a), h))
    m.patch('trim', [ring(0.089, 0.001), ring(0.087, 0.006), ring(0.083, 0.005)], black)
    m.patch('trim', [ring(0.083, 0.005), ring(0.08, 0.006)], steel)
    const notch = range(2, 0.084, 0.102).map(r => [
      skin(1.934 + r, y - 0.006, 0.006),
      skin(1.934 + r, y + 0.006, 0.006)
    ])
    m.patch('trim', notch, deep)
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
  beacon(m, s, fine)
  engine(m, s, fine)
  mirror(m, s, fine)
  waist(m, s, fine)
  quarter(m, s, fine)
  face(m, s, fine, skin[0])
  back(m, s, fine, skin.at(-1))
}

export const pursuit = {
  profile: panels,
  roof,
  sills: true,
  square: true,
  apron,
  bow: 0.249,
  stern: 0.213,
  stripes: [
    [0.071, 0.113],
    [0.131, 0.146]
  ],
  printHeight: 0.404,
  decal: 'check',
  spokes: forged,
  mount(assembly, _aero, trike) {
    if (!trike) return
    assembly.scale.set(0.66, 0.565, 0.745)
    assembly.position.set(0, 0.715, 0.153)
  },
  shadowWing: { sport: [1.211, 0.984, 0.239], fin: [1.537, 1.013, 0.232] },
  outlet,
  body,
  aero: kit
}
