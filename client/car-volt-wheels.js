import { black, silver, steel, tau } from './car-curves.js'

// Eight deep-dish vanes rise from the recessed hub to form a broken
// aero disc. A vent is left behind each polished leading edge so the
// rotor and caliper remain visible. Use the same dye on the metal and
// its bevels, leaving the intake and carbon inserts dark.
export function turbines(m, polar, traffic) {
  const far = traffic && traffic !== 'near'
  const sections = [
    // Radius, depth, leading and trailing angles, silver share
    [0.067, -0.021, -0.316, 0.104, 0.712],
    [0.093, -0.012, -0.254, 0.094, 0.614],
    [0.137, 0.001, -0.196, 0.125, 0.415],
    [0.172, 0.006, -0.122, 0.316, 0.378],
    [0.220, 0.009, -0.042, 0.575, 0.425],
    [0.264, 0.007, 0.031, 0.749, 0.533],
    [0.286, 0.001, 0.064, 0.832, 0.811]
  ]
  const ribs = far ? [sections[0], sections[3], sections[6]] : sections
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8
    const face = ribs.map(([r, d, lo, hi, f]) => {
      const p = (u, h) => polar(d + h, r, a + lo + (hi - lo) * u)
      return [
        p(-0.022, -0.025), p(0, -0.006),
        p(0.039, -0.001), p(0.126, 0.002),
        p(f - 0.043, 0.004), p(f, 0.001),
        p(f + 0.031, -0.005), p(0.893, -0.007),
        p(0.966, -0.009), p(1, -0.023)
      ]
    })
    const band = (ids, colour, tone) => m.rim(face.map(row => ids.map(i => row[i])), colour, tone)
    if (traffic) {
      band([1, 5], silver, 1)
      band([5, 9], 0x34373c, 0.22)
      continue
    }
    band([0, 1], black)
    band([1, 2], steel, 0.7)
    band([2, 3], 0xcbd3d7, 1.06)
    band([3, 4], silver, 0.96)
    band([4, 5], 0x91a1b2, 0.76)
    band([5, 6, 7], 0x34373c, 0.22)
    band([7, 8], steel, 0.51)
    band([8, 9], black)
  }
}
