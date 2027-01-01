import { black, carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'

function helmet(m, p, fine) {
  // Helmet shell and recessed visor have independent radii around the
  // driver's face. The two halves share their centre line at the chin.
  const angles = range(fine ? 24 : 10, 0, Math.PI)
  const shell = [
    [0.783, 0.082, 0.103, 0.062],
    [0.803, 0.134, 0.168, 0.043],
    [0.838, 0.151, 0.172, 0.042],
    [0.895, 0.159, 0.165, 0.049],
    [0.947, 0.166, 0.17, 0.055],
    [1.003, 0.16, 0.157, 0.054],
    [1.042, 0.143, 0.142, 0.059],
    [1.075, 0.111, 0.113, 0.065],
    [1.098, 0.059, 0.065, 0.067],
    [1.105, 0, 0, 0.069]
  ]
  const at = (a, [h, w, d, z]) => p(w * Math.sin(a), h, z - d * Math.cos(a))
  const ribs = shell.map(r => angles.map(a => at(a, r)))
  m.patch('trim', ribs.slice(0, 2), deep)
  m.patch('trim', ribs.slice(1, 4), 0xffb506)
  m.patch('trim', ribs.slice(3, 6), 0xe2edf4)
  m.patch('trim', ribs.slice(5), 0xffb506)
  const visor = range(fine ? 17 : 7, 0, 1.41).map(a => {
    const pos = (h, w, d) => at(a, [h + 0.011 * Math.cos(a), w, d, 0.044])
    return [
      pos(0.877, 0.153, 0.166),
      pos(0.885, 0.166, 0.182),
      pos(0.903, 0.174, 0.184),
      pos(0.944, 0.178, 0.183),
      pos(0.973, 0.172, 0.178),
      pos(0.985, 0.168, 0.175),
      pos(0.99, 0.159, 0.16)
    ]
  })
  m.patch(
    'trim',
    visor.map(r => r.slice(0, 2)),
    black
  )
  m.patch(
    'glass',
    visor.map(r => r.slice(1, 6))
  )
  m.patch(
    'trim',
    visor.map(r => r.slice(5)),
    deep
  )
  m.patch(
    'trim',
    visor.map(r => r.slice(4, 6).map(([x, y, z]) => [x * 1.01, y, z - 0.002])),
    0xb32e1d
  )
  if (!fine) return
  for (const [a, b, tint] of [
    [0.24, 0.379, deep],
    [0.412, 0.59, 0xc52517],
    [1.52, 1.957, deep],
    [1.96, 2.053, 0xe7ecef]
  ]) {
    m.patch(
      'trim',
      shell.slice(5).map(r =>
        range(3, a, b).map(angle => {
          const [x, y, z] = at(angle, r)
          return [x * 1.011, y + 0.0015, z - 0.0018 * Math.cos(angle)]
        })
      ),
      tint
    )
  }
  const pin = range(12, 0, tau).map(a => {
    const q = (x, r) => p(x, 0.934 + r * Math.sin(a), 0.014 + r * Math.cos(a))
    return [q(0.151, 0.027), q(0.174, 0.026), q(0.179, 0.018), q(0.179, 0)]
  })
  m.patch('trim', pin, steel)
  for (const y of [0.832, 0.849])
    m.patch(
      'trim',
      range(5, 0, 0.267).map(a => [0.0, 0.009].map(h => at(a, [y + h, 0.152, 0.175, 0.042]))),
      black
    )
}

function driver(m, p, fine) {
  // Bucket with a deep headrest, belts and both hands on the wheel.
  m.patch(
    'trim',
    [
      [p(0, 0.612, -0.298), p(0.175, 0.651, -0.298), p(0.219, 0.727, -0.298)],
      [p(0, 0.676, 0.029), p(0.184, 0.676, 0.021), p(0.229, 0.747, 0.021)],
      [p(0, 0.774, 0.203), p(0.186, 0.822, 0.094), p(0.232, 0.845, 0.056)],
      [p(0, 0.855, 0.194), p(0.154, 0.844, 0.136), p(0.233, 0.857, 0.098)],
      [p(0, 0.907, 0.239), p(0.132, 0.883, 0.231), p(0.248, 0.836, 0.196)]
    ],
    0x23252b
  )
  const shoulder = [
    [p(0, 0.69, -0.216), p(0.133, 0.676, -0.216), p(0.134, 0.661, -0.246)],
    [p(0, 0.79, -0.114), p(0.169, 0.784, -0.111), p(0.198, 0.734, -0.151)],
    [p(0, 0.837, 0.041), p(0.163, 0.834, 0.024), p(0.212, 0.764, -0.016)],
    [p(0, 0.809, 0.141), p(0.155, 0.833, 0.105), p(0.229, 0.788, 0.071)]
  ]
  m.patch('trim', shoulder, 0x141932)
  m.patch(
    'trim',
    shoulder.map(r => [0.57, 0.804].map(t => r[0].map((x, i) => mix(x, r[1][i], t) + (i === 1 ? 0.004 : 0)))),
    0xb32e1d
  )
  bar(m, p(0.183, 0.743, 0.017), p(0.194, 0.679, -0.18), 0.056, deep, fine ? 11 : 5)
  bar(m, p(0.194, 0.679, -0.18), p(0.136, 0.756, -0.325), 0.045, 0x141932, fine ? 11 : 5)
  bar(m, p(0.136, 0.756, -0.325), p(0.138, 0.766, -0.389), 0.047, 0xffb506, fine ? 11 : 5)
  if (fine) {
    const controls = range(6, 0, 0.126).map(x => [
      p(x, 0.69, -0.392),
      p(x, 0.806 - 0.016 * (x / 0.126) ** 4, -0.414),
      p(x, 0.809 - 0.016 * (x / 0.126) ** 4, -0.39),
      p(x, 0.686, -0.361)
    ])
    m.patch('weave', controls)
    m.patch('glass', [
      [p(0, 0.768, -0.381), p(0.061, 0.768, -0.381)],
      [p(0, 0.798, -0.387), p(0.061, 0.798, -0.387)]
    ])
    for (const [x, c] of [
      [0.016, 0x4ac996],
      [0.04, 0xffb506],
      [0.066, 0xd31a0e]
    ])
      bar(m, p(x, 0.805, -0.402), p(x, 0.813, -0.402), 0.005, c, 5)
  }
  helmet(m, p, fine)
}

function halo(m, p, fine) {
  const section = [
    // x,y,z; outward normal in plan; half width and height
    [0, 1.034, -0.407, 0, -1, 0.048, 0.037],
    [0.116, 1.035, -0.389, 0.32, -0.94, 0.036, 0.032],
    [0.193, 1.036, -0.342, 0.714, -0.701, 0.031, 0.031],
    [0.25, 1.031, -0.26, 0.934, -0.355, 0.03, 0.031],
    [0.273, 1.013, -0.16, 0.989, -0.084, 0.029, 0.031],
    [0.276, 0.986, -0.039, 0.998, 0.036, 0.028, 0.029],
    [0.266, 0.934, 0.069, 0.994, 0.112, 0.03, 0.034],
    [0.261, 0.862, 0.151, 0.997, 0.141, 0.04, 0.041],
    [0.261, 0.802, 0.207, 1, 0.11, 0.059, 0.043]
  ]
  const frame = loft(section, fine ? 3 : 1).map(([x, y, z, nx, nz, w, h]) =>
    range(fine ? 14 : 7, 0, tau).map(a => {
      const radial = w * Math.cos(a)
      return p(x + nx * radial, y + h * Math.sin(a), z + nz * radial)
    })
  )
  m.patch(
    'paint',
    frame.map(r => r.slice(0, fine ? 9 : 5)),
    carbon,
    true
  )
  m.patch(
    'weave',
    frame.map(r => r.slice(fine ? 8 : 4))
  )
  const bridge = [
    [0.731, -0.537, 0.042, 0.079],
    [0.812, -0.511, 0.024, 0.048],
    [0.957, -0.456, 0.018, 0.039],
    [1.022, -0.42, 0.033, 0.048],
    [1.039, -0.414, 0.037, 0.045]
  ].map(([y, z, w, d]) =>
    range(fine ? 10 : 5, 0, Math.PI).map(a => p(w * Math.sin(a), y, z - d * Math.cos(a)))
  )
  m.patch('weave', bridge)
  // Mirrors, swept out over the upper lips of the radiators.
  bar(m, p(0.321, 0.676, -0.547), p(0.557, 0.828, -0.521), 0.012, carbon, 6)
  bar(m, p(0.699, 0.648, -0.512), p(0.632, 0.833, -0.51), 0.009, carbon, 5)
  const housing = range(fine ? 14 : 7, 0, tau).map(a => {
    const at = (w, h, z) => p(0.594 + w * Math.cos(a), 0.849 + h * Math.sin(a), z + 0.016 * Math.cos(a))
    return [
      at(0, 0, -0.591),
      at(0.093, 0.031, -0.577),
      at(0.109, 0.042, -0.532),
      at(0.101, 0.035, -0.494),
      at(0.085, 0.027, -0.492),
      at(0, 0, -0.501)
    ]
  })
  m.patch(
    'paint',
    housing.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    housing.map(r => r.slice(3, 5)),
    deep
  )
  m.patch(
    'trim',
    housing.map(r => r.slice(4)),
    silver
  )
}

function engine(m, p, fine) {
  // A slender engine cover. The sidepod ends before either rear tyre.
  const sections = [
    [0.221, 0.329, 1.142, 0.806, 0.127],
    [0.305, 0.363, 1.219, 0.855, 0.128],
    [0.51, 0.359, 1.197, 0.864, 0.129],
    [0.737, 0.346, 1.14, 0.807, 0.132],
    [0.934, 0.32, 1.075, 0.746, 0.136],
    [1.191, 0.282, 0.994, 0.688, 0.149],
    [1.463, 0.245, 0.873, 0.637, 0.184],
    [1.695, 0.212, 0.796, 0.611, 0.257],
    [1.81, 0.193, 0.693, 0.598, 0.293]
  ]
  function row([z, w, h, y, b]) {
    const r = (x, k) => p(x * w, k, z)
    return [
      r(0, h),
      r(0.134, h - 0.004),
      r(0.268, h - 0.031),
      r(0.359, mix(h, y, 0.294)),
      r(0.4, mix(h, y, 0.62)),
      r(0.609, mix(h, y, 0.913)),
      r(0.897, y + 0.016),
      r(1, y - 0.062),
      r(0.956, mix(y, b, 0.691)),
      r(0.624, b),
      r(0, b)
    ]
  }
  const rows = loft(sections, fine ? 5 : 1).map(row)
  m.patch(
    'paint',
    rows.map(r => r.slice(0, 9)),
    carbon,
    true
  )
  m.patch(
    'weave',
    rows.map(r => r.slice(8))
  )
  for (const r of [rows[0], rows.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], deep)
  // Raised roll hoop and the intake just above the helmet.
  const ring = range(fine ? 17 : 8, 0, Math.PI).map(a => {
    const at = (r, z) =>
      p(0.147 * r * Math.sin(a) * (1 + 0.2 * Math.cos(a)), 1.121 + 0.115 * r * Math.cos(a), z)
    return [
      at(0.55, 0.631),
      at(1, 0.313),
      at(1, 0.221),
      at(0.936, 0.182),
      at(0.788, 0.184),
      at(0.733, 0.213),
      at(0.603, 0.218),
      at(0, 0.218)
    ]
  })
  m.patch(
    'paint',
    ring.map(r => r.slice(0, 5))
  )
  m.patch(
    'weave',
    ring.map(r => r.slice(4, 7))
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(6)),
    black
  )
  const fin = rows.slice(1, -1).map(r => {
    const [, y, z] = r[0]
    const h = y + 0.148 * Math.sin(((z - 0.22) * Math.PI) / 1.79) * (z - 0.17)
    return [p(0.026, y - 0.016, z), p(0.009, h, z), p(0, h, z)]
  })
  m.patch('paint', fin)
  const chevron = rows.filter(r => r[0][2] > 0.353 && r[0][2] < 1.727)
  if (chevron.length > 1) {
    // A tapering panel on the engine cowl follows the shoulder into
    // the gearbox. The car's accent colour wraps all the way over it.
    const band = chevron.map(r => {
      const z = r[0][2]
      const t = Math.sin(((z - 0.32) * Math.PI) / 1.44)
      return [1 - 0.78 * t, 1 - 0.617 * t, 1].map(u =>
        r[4].map((x, i) => mix(x, r[5][i], u) + (i === 1 ? 0.003 : 0))
      )
    })
    m.patch(
      'stock',
      band.map(r => r.slice(0, 2))
    )
    m.patch(
      'stock',
      band.map(r => [r[1].map((x, i) => mix(x, r[2][i], 0.239)), r[2]])
    )
  }
  if (fine) {
    // Half-open gills vent the inboard channel at the rear of the pod.
    for (const r of rows.slice(14, 30).filter((_, i) => i % 2 === 0)) {
      const j = rows.indexOf(r)
      m.patch(
        'weave',
        [r, rows[j + 1]].map((v, k) =>
          v.slice(5, 8).map(([x, y, z]) => [x * (k ? 1.048 : 1.008), y + (k ? 0.014 : 0.002), z])
        )
      )
    }
  }
  if (p(1, 0, 0)[0] > 0) bar(m, p(0, 1.21, 0.33), p(0, 1.279, 0.33), 0.022, deep, fine ? 10 : 5)
  bar(m, p(0, 1.277, 0.33), p(0.114, 1.277, 0.33), 0.022, deep, fine ? 10 : 5)
  bar(m, p(0.071, 1.277, 0.33), p(0.118, 1.277, 0.33), 0.025, 0xffb506, fine ? 10 : 5)
  if (fine) bar(m, p(0.091, 1.277, 0.327), p(0.091, 1.277, 0.299), 0.012, black, 10)
}

export function cockpit(m, p, fine) {
  engine(m, p, fine)
  driver(m, p, fine)
  halo(m, p, fine)
}
