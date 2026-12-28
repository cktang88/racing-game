// Ten bifurcated graphite spokes, with two roots for each hub bolt.
// The turned face and satin shoulders both take custom rim colours.
// Keep the machined lip and the warm finish on the fasteners distinct.
import { deep, carbon, tau, range } from './car-curves.js'

export function dieci(m, polar, traffic) {
  const near = traffic === 'near'
  // Radius and face depth in metres, then split, half width and rake
  // in radians. Both prongs sweep forward over the brake bell and curl
  // back together just before they meet the bead.
  const sections = [
    [0.069, -0.016, 0.095, 0.095, 0],
    [0.104, -0.006, 0.097, 0.088, 0.046],
    [0.158, 0.004, 0.114, 0.071, 0.092],
    [0.218, 0.008, 0.12, 0.056, 0.085],
    [0.263, 0.009, 0.105, 0.042, 0.046],
    [0.287, 0.003, 0.092, 0.043, 0.028]
  ]
  const profile = traffic && !near ? [sections[0], sections[2], sections[5]] : sections
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * tau) / 10
    for (const side of [-1, 1]) {
      const blade = profile.map(([r, depth, angle, width, rake]) => {
        const p = (u, d) => polar(depth + d, r, a + rake + side * (angle + width * u))
        return [
          p(-1.05, -0.021),
          p(-1, -0.001),
          p(-0.736, 0.002),
          p(0.68, 0.004),
          p(0.88, 0.001),
          p(1.045, -0.019)
        ]
      })
      const stripe = (i, finish, tint) =>
        m.rim(
          blade.map(row => row.slice(i, i + 2)),
          finish,
          tint
        )
      if (traffic) {
        m.rim(
          blade.map(r => [r[1], r[near ? 3 : 4]]),
          0x35373d,
          0.77
        )
        if (near) stripe(3, 0xaab6bf, 1.12)
        continue
      }
      m.patch(
        'trim',
        blade.map(r => r.slice(0, 2)),
        deep
      )
      stripe(1, 0x35373d, 0.49)
      stripe(2, 0x34373c, 0.85)
      stripe(3, 0xaab6bf, 1.12)
      stripe(4, deep, 0.33)
    }
  }
  if (traffic) {
    const arc = range(near ? 32 : 20, 0, tau)
    m.rim(
      arc.map(a => [polar(-0.012, 0.275, a), polar(0.008, 0.281, a), polar(0.003, 0.29, a)]),
      0x34373c,
      0.8
    )
    const hub = range(near ? 16 : 10, 0, tau)
    m.patch(
      'trim',
      hub.map(a => [polar(0.001, 0.047, a), polar(0.008, 0.034, a), polar(0.009, 0, a)]),
      0x23252b
    )
    m.patch(
      'trim',
      hub.map(a => [polar(0.009, 0.027, a), polar(0.01, 0.019, a)]),
      0xb07e47
    )
    return
  }
  // Dark barrel edge. The turned strip overhangs the rolled
  // standard rim but leaves the tyre sidewall and grooves exposed.
  const turned = range(52, 0, tau).map(a => [
    polar(-0.071, 0.265, a),
    polar(-0.039, 0.264, a),
    polar(-0.013, 0.267, a),
    polar(0.005, 0.272, a),
    polar(0.01, 0.278, a),
    polar(0.011, 0.281, a),
    polar(0.008, 0.289, a),
    polar(0.005, 0.294, a),
    polar(-0.002, 0.296, a)
  ])
  const band = (a, b, dye, tint) =>
    m.rim(
      turned.map(r => r.slice(a, b + 1)),
      dye,
      tint
    )
  band(0, 2, deep, 0.21)
  band(2, 4, 0x35373d, 0.53)
  band(4, 5, 0x91a1b2, 0.99)
  band(5, 6, 0x34373c, 0.61)
  band(6, 8, carbon, 0.45)
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const q = range(6, 0, tau).map(t => {
      const point = (r, x) => [
        x,
        0.055 * Math.sin(a) + r * Math.cos(t),
        0.055 * Math.cos(a) + r * Math.sin(t)
      ]
      return [point(0.011, 0.002), point(0.01, 0.009), point(0.005, 0.009)]
    })
    m.patch('trim', q, 0xb07e47)
  }
}
