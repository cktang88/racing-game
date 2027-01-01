// A pair of extractor trays eases pressure
// behind the charge cooler, with raised carbon vanes folded over each lip.
import { black, deep, doorPoint, mix, range, section, silver, steel, tau } from './car-curves.js'
import { hoodPoint } from './car-volt-rails.js'
import { bar } from './car-interior.js'

export function bonnet(m, s, fine) {
  const at = (x, z, h) => {
    const point = hoodPoint(m, s, x, z, fine)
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

// Continue both impact beams to the trailing edges of their wheel arches.
// These folds run over the existing skin so that the painted quarters,
// pressure vanes and dark lower splitter close together from the side.
export function returns(m, s, fine) {
  const edges = []
  for (const rear of [false, true]) {
    const z0 = rear ? 1.882 : -1.879,
      end = rear ? 2.254 : -2.315
    const stations = range(fine ? 14 : 6)
    const cheek = (t, y, d) => {
      const z = mix(z0, end, t)
      const row = section(z, s, m.body, m.trike)
      const p = doorPoint(row, (row.h - y) / (row.h - row.bottom), d)
      return p
    }
    const edge = rear ? 0.566 : 0.47
    const face = stations.map(t => {
      const point = (y, h) => cheek(t, y, h + 0.052 * t)
      return [
        point(edge + 0.067, -0.017),
        point(edge + 0.038, 0.011),
        point(edge + 0.016, 0.014),
        point(edge + 0.01, 0.005),
        point(edge - 0.007, 0.007),
        point(edge - 0.014, 0.02),
        point(edge - 0.027, 0.019),
        point(0.25, 0.035),
        point(0.188, 0.066),
        point(0.151, 0.072),
        point(0.133, 0.061),
        point(0.141, -0.059)
      ]
    })
    m.patch(
      'paint',
      face.map(r => r.slice(0, 4))
    )
    m.patch(
      'trim',
      face.map(r => r.slice(3, 6)),
      deep
    )
    m.patch(
      'paint',
      face.map(r => r.slice(5))
    )
    const cap = face[0]
    m.patch('trim', [cap, cap.map(() => cap[7])], deep)
    const sill = stations.map(t => {
      const [x, , z] = cheek(t, 0.154, 0.076 + 0.046 * t)
      return [
        [x, 0.152, z],
        [x + s * 0.027, 0.136, z],
        [x + s * 0.022, 0.108, z],
        [x - s * 0.141, 0.107, z]
      ]
    })
    m.patch('weave', sill)
    edges.push(face.at(-1))
    const bottom = sill[0]
    m.patch('weave', [bottom, bottom.map(() => cap[9])])
    // The outer fence of a pair of short dive planes. One plane remains
    // prominent in the traffic model.
    if (!rear)
      for (const h of fine ? [0.21, 0.329] : [0.245]) {
        const blade = stations.map(t => {
          const y = h + (1 - t) ** 2 * 0.094
          const w = 0.117 * Math.sin(Math.PI * t) ** 0.5 + 0.051
          return [
            cheek(t, y - 0.018, 0.017),
            cheek(t, y, w),
            cheek(t, y + 0.017, w + 0.004),
            cheek(t, y + 0.019, w - 0.004)
          ]
        })
        m.patch('weave', blade)
      }
    if (rear && fine) {
      m.patch(
        'trim',
        range(9, 0.236, 0.811).map(t => [cheek(t, 0.516, 0.061), cheek(t, 0.298, 0.064)]),
        black
      )
      for (const y of range(3, 0.316, 0.471))
        m.patch(
          'weave',
          range(6, 0.244, 0.805).map(t => [
            cheek(t, y, 0.066),
            cheek(t, y + 0.022, 0.084),
            cheek(t, y + 0.039, 0.077)
          ])
        )
    }
  }
  return edges
}

export function raceHardware(m, s, fine) {
  // A flush dry-break filler on the rear quarter leaves the door graphic clear.
  if (s > 0) {
    const disk = (angle, r, d) => {
      const z = 1.957 + r * Math.cos(angle)
      const row = section(z, s, m.body, m.trike)
      const y = 0.741 + r * Math.sin(angle)
      return doorPoint(row, (row.h - y) / (row.h - row.bottom), d)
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
  if (!fine) return
  const flare = range(18, -0.808, 0.829).map(z => {
    const row = section(z, s, m.body, m.trike)
    return [doorPoint(row, 0.018, 0.004), doorPoint(row, 0.029, 0.005)]
  })
  m.patch('trim', flare, deep)
  // Anchor the aerial over the rear hoop, clear of the driver and camera.
  if (s < 0) {
    const base = [-0.42, 1.452, 0.51]
    bar(m, base, [-0.42, 1.497, 0.541], 0.026, black)
    bar(m, [-0.42, 1.486, 0.532], [-0.42, 1.691, 0.697], 0.004, deep, 5)
  }
}
