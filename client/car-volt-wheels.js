import { black, carbon, silver, tau } from './car-curves.js'

// Five turbine vanes. A satin bevel winds out from each lug and forks
// around a triangular relief, framed by a polished outer arc. Traffic
// keeps the same negative space at substantially lower resolution.
export function turbines(m, polar, traffic) {
  const stations = [
    // Radius, depth, twist, leading edge, shoulder, relief, trailing edge
    [0.058, -0.023, -0.068, -0.483, -0.163, 0.139, 0.411],
    [0.114, -0.009, -0.018, -0.253, 0.037, 0.079, 0.25],
    [0.189, 0.002, 0.124, -0.233, -0.04, 0.057, 0.215],
    [0.23, 0.005, 0.194, -0.246, -0.102, 0.116, 0.271],
    [0.266, 0.005, 0.234, -0.387, -0.148, 0.246, 0.393],
    [0.283, -0.001, 0.253, -0.414, -0.127, 0.329, 0.527]
  ]
  const graphite = 0x282d3a
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const strip = stations.map(([r, x, d, left, u, v, right]) => {
      const at = (t, h) => polar(x + h, r, a + d + t)
      return [
        at(left - 0.014, -0.031),
        at(left, -0.005),
        at(left + 0.024, 0.001),
        at(u - 0.024, 0.002),
        at(u, -0.002),
        at(u + 0.006, -0.014),
        at(v - 0.008, -0.017),
        at(v, -0.004),
        at(v + 0.019, 0.003),
        at(right - 0.022, 0.001),
        at(right, -0.003),
        at(right + 0.02, -0.026)
      ]
    })
    const rows = traffic && traffic !== 'near' ? [strip[0], strip[2], strip[5]] : strip
    const band = (indices, color, tone) =>
      m.rim(
        rows.map(row => indices.map(k => row[k])),
        color,
        tone
      )
    if (traffic) {
      band([1, 4], silver, 1)
      if (traffic === 'near') {
        band([4, 7], graphite, 0.32)
        band([7, 10], 0x8894a1, 0.73)
      }
      continue
    }
    band([0, 1], black)
    band([1, 2], 0x8c98aa, 0.72)
    band([2, 3], silver, 1)
    band([3, 4], 0x8492a0, 0.72)
    band([4, 5, 6, 7], carbon, 0.27)
    band([7, 8], silver, 0.88)
    band([8, 9, 10], graphite, 0.43)
    band([10, 11], black)
    // A second isolated arc picks out the outer edge of each turbine.
    const wing = Array.from({ length: 7 }, (_, j) => {
      const v = j / 6,
        theta = a + 0.125 + 0.406 * v
      const at = (x, r) => polar(x, r, theta)
      return [at(0.003, 0.263), at(0.008, 0.272), at(0.007, 0.281), at(-0.001, 0.288)]
    })
    m.rim(wing, 0xaab6bf, 0.96)
  }
}
