// Ten bifurcated graphite spokes, with two roots for each hub bolt.
// The turned face and satin shoulders both take custom rim colours.
// Keep the machined lip and the warm finish on the fasteners distinct.
import { deep, steel, carbon, tau, range } from './car-curves.js'

export function dieci(m, polar, traffic) {
  const near = traffic === 'near'
  // Radius, face depth, branch centre and half width in radians.
  const sections = [
    [0.066, -0.019, 0.078, 0.081],
    [0.101, 0.001, 0.076, 0.074],
    [0.161, 0.008, 0.105, 0.047],
    [0.246, 0.008, 0.142, 0.034],
    [0.281, 0.004, 0.151, 0.041],
    [0.29, 0.001, 0.152, 0.045]
  ]
  const profile = traffic && !near ? [sections[0], sections[1], sections[4]] : sections
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * tau) / 10
    for (const side of [-1, 1]) {
      const blade = profile.map(([r, depth, angle, width]) => {
        const p = (u, d) => polar(depth + d, r, a + side * (angle + width * u))
        return [
          p(-1.07, -0.025),
          p(-1, -0.003),
          p(-0.73, 0.001),
          p(0.49, 0.0035),
          p(0.73, 0.0035),
          p(1, -0.024)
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
        if (near) stripe(3, 0x91a1b2, 1)
        continue
      }
      m.patch(
        'trim',
        blade.map(r => r.slice(0, 2)),
        deep
      )
      stripe(1, steel, 0.55)
      stripe(2, 0x34373c, 0.81)
      stripe(3, 0x91a1b2, 1)
      stripe(4, carbon, 0.53)
    }
  }
  if (traffic) return
  // Dark barrel edge. The turned strip overhangs the rolled
  // standard rim but leaves the tyre sidewall and grooves exposed.
  const turned = range(44, 0, tau).map(a => [
    polar(-0.01, 0.271, a),
    polar(0.004, 0.276, a),
    polar(0.006, 0.289, a),
    polar(0.005, 0.295, a),
    polar(-0.002, 0.296, a)
  ])
  m.rim(
    turned.map(r => r.slice(0, 3)),
    carbon,
    0.55
  )
  m.rim(
    turned.map(r => r.slice(2)),
    0x202229,
    0.71
  )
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
