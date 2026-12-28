// The five anchors match the five lugs in the common hub. Each long
// blade has a diamond-cut face and a return to the polished outer rim.
// The taper runs the same way around each wheel, including on the trike.
import { deep, steel, silver, tau } from './car-curves.js'

export function cinque(m, polar, traffic) {
  const near = traffic === 'near'
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * tau) / 5
    const primary = [
      [0.051, -0.023, -0.009, 0.245],
      [0.078, -0.012, 0.019, 0.292],
      [0.109, -0.006, 0.055, 0.206],
      [0.189, 0.004, 0.121, 0.119],
      [0.249, 0.006, 0.225, 0.135],
      [0.284, 0.001, 0.278, 0.175]
    ]
    const branch = [
      [0.058, -0.021, -0.106, 0.258],
      [0.083, -0.012, -0.153, 0.221],
      [0.15, 0.002, -0.211, 0.107],
      [0.208, 0.002, -0.204, 0.088],
      [0.266, 0.003, -0.153, 0.066],
      [0.284, -0.002, -0.123, 0.082]
    ]
    for (const path of [primary, branch]) {
      const main = path === primary
      const rows = path.map(([r, x, turn, w]) => {
        const at = (angle, h) => polar(x + h, r, a + turn + w * angle)
        return [
          at(-1.092, -0.031),
          at(-1, -0.005),
          at(-0.886, -0.001),
          at(main ? -0.354 : 0.04, 0.001),
          at(main ? -0.142 : 0.218, 0.003),
          at(0.844, 0.001),
          at(1, -0.003),
          at(1.085, -0.032)
        ]
      })
      if (traffic) {
        const spoke = near ? rows : [rows[0], rows[3], rows[5]]
        if (near)
          m.rim(
            spoke.map(r => [r[1], r[3]]),
            main ? steel : silver,
            main ? 0.434 : 1
          )
        m.rim(
          spoke.map(r => [r[near ? 3 : 1], r[6]]),
          main ? silver : steel,
          main ? 1 : 0.712
        )
        continue
      }
      m.patch(
        'trim',
        rows.map(r => r.slice(0, 2)),
        deep
      )
      m.rim(
        rows.map(r => r.slice(1, 4)),
        main ? steel : silver,
        main ? 0.521 : 1
      )
      m.rim(
        rows.map(r => r.slice(3, 6)),
        main ? silver : steel,
        main ? 1 : 0.754
      )
      m.rim(
        rows.map(r => r.slice(5, 7)),
        0x91a1b2,
        0.85
      )
      m.patch(
        'trim',
        rows.map(r => r.slice(6)),
        deep
      )
      if (main) {
        m.patch(
          'trim',
          path
            .slice(2)
            .map(([r, x, turn, w]) => [-0.077, 0.034].map(t => polar(x + 0.004, r, a + turn + w * t))),
          deep
        )
      }
    }
    if (!traffic) {
      const rim = [
        [0.248, 0.244, 0.002],
        [0.257, 0.306, 0.005],
        [0.27, 0.388, 0.006],
        [0.283, 0.429, 0.004]
      ]
      m.rim(
        rim.map(([r, t, x]) => [polar(x, r, a + t), polar(x, r, a + t + 0.097)]),
        silver,
        1
      )
    }
  }
}
