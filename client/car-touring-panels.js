// A pair of extractor trays eases pressure
// behind the charge cooler, with raised carbon vanes folded over each lip.
import { black, deep, mix, range, silver, steel, tau } from './car-curves.js'
import { flank, panelPoint } from './car-touring-shell.js'
import { bar } from './car-interior.js'

export function bonnet(m, s, fine, skin) {
  const at = (x, z, h) => {
    const point = panelPoint(skin, x, z)
    point[1] += h
    return point
  }
  const tray = (u, t, d) => {
    const x = 0.26 + u * mix(0.308, 0.24, t) + 0.082 * t
    return at(x, -2.028 + 0.484 * t + 0.06 * u, d)
  }
  const stations = range(fine ? 7 : 3)
  m.patch(
    'trim',
    stations.map(t => stations.map(u => tray(u, t, 0.008))),
    black
  )
  for (const u of [0, 1]) {
    const sign = u === 0 ? 1 : -1
    m.patch(
      'paint',
      stations.map(t => [
        tray(u - 0.021 * sign, t, 0.003),
        tray(u, t, 0.017),
        tray(u + 0.029 * sign, t, 0.021),
        tray(u + 0.052 * sign, t, 0.008)
      ])
    )
  }
  const count = fine ? 5 : 3
  for (let i = 0; i < count; i++) {
    const t = i / count
    const louvre = stations.map(u => [
      tray(u, t, 0.009),
      tray(u, t + 0.485 / count, 0.024),
      tray(u, t + 0.58 / count, 0.027),
      tray(u, t + 0.62 / count, 0.011)
    ])
    m.patch('trim', louvre, deep)
    if (fine)
      m.patch(
        'trim',
        louvre.map(r => [r[1], r[2]].map(([x, y, z]) => [x, y + 0.002, z])),
        steel
      )
  }
  if (!fine) return
  const seam = range(22, -2.313, -1.117).map(z => {
    const x = 0.712 - 0.059 * (z + 1.129)
    return [at(x, z, 0.005), at(x + 0.006, z, 0.005)]
  })
  m.patch('trim', seam, deep)
  for (const [x, z] of [
    [0.657, -2.155],
    [0.598, -1.312]
  ]) {
    const angle = range(16, 0, tau)
    const lock = (q, r, h) => at(x + Math.sin(q) * r, z + Math.cos(q) * r, h)
    const ring = (a, b, c) =>
      m.patch(
        'trim',
        angle.map(q => [lock(q, ...a), lock(q, ...b)]),
        c
      )
    ring([0.042, 0.003], [0.038, 0.009], black)
    ring([0.038, 0.009], [0.019, 0.009], silver)
    ring([0.019, 0.009], [0, 0.012], black)
    bar(m, at(x - 0.018, z + 0.021, 0.017), at(x + 0.018, z - 0.021, 0.016), 0.005, 0xd31a0e, 5)
  }
}

export function raceHardware(m, s, fine, skin) {
  // A flush dry-break filler on the rear quarter leaves the door graphic clear.
  if (s > 0) {
    const disk = (angle, r, d) => {
      const z = 1.973 + r * Math.cos(angle)
      const y = 0.741 + r * Math.sin(angle)
      return flank(skin, z, y, d)
    }
    const ring = (a, b, c) =>
      m.patch(
        'trim',
        range(fine ? 26 : 10, 0, tau).map(q => [disk(q, ...a), disk(q, ...b)]),
        c
      )
    ring([0.093, 0.003], [0.084, 0.023], deep)
    ring([0.084, 0.023], [0.069, 0.024], silver)
    ring([0.069, 0.024], [0.046, 0.018], black)
    ring([0.046, 0.018], [0.035, 0.03], steel)
    ring([0.035, 0.03], [0, 0.022], deep)
    if (fine)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        m.patch(
          'trim',
          [a, a + 0.093].map(q => [disk(q, 0.081, 0.025), disk(q, 0.073, 0.026)]),
          black
        )
      }
  }
}
