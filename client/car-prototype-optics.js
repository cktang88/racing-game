import { black, deep, range, silver, steel, tau } from './car-curves.js'

// Smoked recess follows the top of the pod around the crash beam. Each
// projector has its own elliptical reflector, dark pupil and thin halo.
export function optics(m, s, fine, skin) {
  const lamp = (u, t, lift = 0) => {
    const radius = 0.142 * (1 - 0.145 * t - 0.16 * (1 - t) ** 10 - 0.22 * t ** 8)
    const z = -2.393 + 0.045 * t + 0.446 * t * t
    const x = 0.788 + 0.033 * t + (2 * u - 1) * radius
    const [px, h] = skin.deck(x, z)
    // A smooth turn over the very front of the pod. The lower projector
    // straddles the first station, so a clamped deck alone would crease it.
    const crown = 0.445 + 0.542 * t - 0.181 * t * t - 0.017 * (2 * u - 1) ** 2
    const y = Math.max(crown, t < 0.275 ? 0 : h + 0.012)
    const rise = 0.18 + 0.72 * t
    return [px, y + lift * rise, z - lift * (1.03 - rise * 0.5)]
  }
  const us = range(fine ? 13 : 5),
    ts = range(fine ? 18 : 8)
  const glazing = ts.map(t => us.map(u => lamp(u, t)))
  m.patch('glass', glazing, undefined, true)
  // Tuck the outer edge below the paint. The black ceramic mask and
  // brushed frame share their complete boundary with the curved glass.
  for (const seam of [glazing[0], glazing.at(-1), glazing.map(r => r[0]), glazing.map(r => r.at(-1))]) {
    const wall = seam.map(([x, y, z]) => {
      const d = (x - s * 0.81) * 0.077
      return [
        [x, y, z],
        [x + d * 0.42, y - 0.002, z - 0.002],
        [x + d * 0.85, y - 0.007, z + 0.002],
        [x + d, y - 0.022, z + 0.019],
        [x - d * 0.4, y - 0.12, z + 0.098]
      ]
    })
    m.patch(
      'trim',
      wall.map(r => r.slice(0, 3)),
      steel,
      true
    )
    m.patch(
      'trim',
      wall.map(r => r.slice(2)),
      black,
      true
    )
  }
  for (const u of [0.303, 0.697])
    for (const t of [0.387, 0.654]) {
      const bezel = range(fine ? 24 : 9, 0, tau).map(q => {
        const a = 0.143 * Math.cos(q),
          b = (t > 0.5 ? 0.058 : 0.079) * Math.sin(q)
        const v = (r, depth) => lamp(u + a * r, t + b * r, depth)
        return [
          v(1, 0.001),
          v(0.934, 0.005),
          v(0.86, 0.008),
          v(0.758, 0.007),
          v(0.582, 0.004),
          v(0.41, 0.006),
          v(0.28, 0.007),
          v(0, 0.008)
        ]
      })
      const lens = (k, i, j, c) =>
        m.patch(
          k,
          bezel.map(r => r.slice(i, j + 1)),
          c,
          true
        )
      lens('trim', 0, 2, deep)
      lens('light', 2, 3)
      lens('trim', 3, 4, silver)
      lens('glass', 4, 6)
      lens('light', 6, 7)
    }
  for (const band of [0.171, 0.842]) {
    const marker = us.slice(1, -1).map(u => [lamp(u, band, 0.005), lamp(u, band + 0.022, 0.008)])
    m.patch('light', marker)
  }
  // Rear-facing extractor in the centre channel. Form the slot and each
  // vane directly on the deck triangles instead of estimating the height.
  function outlet(u, t, h = 0) {
    const x = 0.193 + 0.045 * t + (0.171 + 0.025 * t) * u
    return skin.deck(x, -1.956 + 0.591 * t + 0.049 * u, h)
  }
  const edge = range(fine ? 15 : 5).map(t => {
    const raise = Math.min(1, t * 7, (1 - t) * 7)
    return [
      outlet(-0.077, t, -0.007),
      outlet(-0.015, t, 0.004 + 0.012 * raise),
      outlet(0.035, t, 0.011),
      outlet(0.51, t, 0.009),
      outlet(0.972, t, 0.012),
      outlet(1.028, t, 0.006 + 0.018 * raise),
      outlet(1.128, t, -0.006)
    ]
  })
  m.patch(
    'weave',
    edge.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    edge.map(r => r.slice(2, 5)),
    black
  )
  m.patch(
    'weave',
    edge.map(r => r.slice(4))
  )
  for (const end of [edge[0], edge.at(-1)])
    m.patch('trim', [end, end.map(([x, y, z]) => [x, y - 0.019, z])], deep)
  for (const t of [0.102, 0.285, 0.468, 0.651, 0.834]) {
    const vane = range(fine ? 8 : 3).map(u => {
      const l = Math.min(1, 5 * u, 5 - 5 * u)
      return [
        outlet(u, t, 0.004),
        outlet(u, t + 0.055, 0.007 + 0.013 * l),
        outlet(u, t + 0.095, 0.009 + 0.015 * l),
        outlet(u, t + 0.102, -0.003)
      ]
    })
    m.patch('trim', vane, deep, true)
  }
  if (fine) {
    // A narrow pressure vent with carbon returns just aft of the crest.
    for (const t of range(6, 0.0, 1)) {
      const z = -1.507 + t * 0.368
      m.patch(
        'trim',
        range(9, 0.727, 0.897).map(x => {
          const f = Math.sin(((x - 0.727) / 0.17) * Math.PI)
          return [
            skin.deck(x, z, -0.001),
            skin.deck(x, z + 0.012, 0.005 + 0.009 * f),
            skin.deck(x, z + 0.027, 0.006 + 0.008 * f),
            skin.deck(x, z + 0.037, -0.003)
          ]
        }),
        black,
        true
      )
    }
  }
}
