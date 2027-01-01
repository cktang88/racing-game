import { black, carbon, deep, range, silver, steel, tau } from './car-curves.js'

// The cover smooths the centre of the wheel while narrow passages around
// the outer rim let the brake duct breathe. Keep the compound bands on
// the rubber independent of the custom rim finish.
export function raceHub(m, point, traffic) {
  const far = traffic && traffic !== 'near'
  const count = far ? 8 : 16
  const ring = (angles, rows, color, tone) =>
    m.rim(
      angles.map(a => rows.map(([x, r]) => point(x, r, a))),
      color,
      tone
    )
  const angles = range(far ? 20 : traffic ? 32 : 64, 0, tau)
  const alloy = 0x343943
  const yellow = 0xffcc38
  for (const a of range(count, 0, tau).slice(0, -1)) {
    const tooth = (r, x, w, shift) =>
      [-1, 0, 1].map(t => point(x - 0.003 * Math.abs(t), r, a + shift + t * w))
    if (far) {
      m.rim([tooth(0.039, 0.011, 0.38, 0), tooth(0.284, 0.008, 0.196, 0.141)], alloy, 0.57)
      continue
    }
    const vents = [
      tooth(0.191, 0.012, 0.2, 0),
      tooth(0.209, 0.012, 0.158, 0.026),
      tooth(0.239, 0.008, 0.104, 0.077),
      tooth(0.265, 0.007, 0.129, 0.128)
    ]
    m.rim(vents, alloy, 0.69)
    if (!traffic) {
      const path = vents.map(r => r[0])
      m.rim([path, path.map(([x, y, z]) => [x - 0.021, y, z])], steel, 0.44)
    }
  }
  if (far) return
  ring(
    angles,
    [
      [0.001, 0.293],
      [0.006, 0.282],
      [0.008, 0.264],
      [0.002, 0.258],
      [-0.012, 0.257]
    ],
    deep,
    0.47
  )
  ring(
    angles,
    [
      [0.008, 0.263],
      [0.009, 0.27]
    ],
    silver,
    1.26
  )
  ring(
    angles,
    [
      [-0.011, 0.053],
      [0.011, 0.073],
      [0.018, 0.081],
      [0.019, 0.141],
      [0.015, 0.189],
      [0.011, 0.198]
    ],
    carbon,
    0.74
  )
  ring(
    angles,
    [
      [0.022, 0.142],
      [0.019, 0.164],
      [0.017, 0.183]
    ],
    deep,
    0.48
  )
  ring(
    angles,
    [
      [0.019, 0.085],
      [0.021, 0.09],
      [0.02, 0.093]
    ],
    steel,
    0.92
  )
  ring(
    range(6, 0, tau),
    [
      [0.005, 0.064],
      [0.021, 0.059],
      [0.027, 0.048],
      [0.027, 0.041]
    ],
    0xd31a0e
  )
  ring(
    range(12, 0, tau),
    [
      [0.027, 0.047],
      [0.028, 0.036],
      [0.025, 0.024],
      [0.021, 0]
    ],
    black
  )
  if (m.sidewall) return
  ring(
    angles,
    [
      [0.004, 0.308],
      [0.004, 0.316]
    ],
    yellow
  )
  if (traffic) return
  for (const start of [0, Math.PI]) {
    const sweep = range(18, start + 0.241, start + 2.134)
    ring(
      sweep,
      [
        [0.003, 0.322],
        [0.001, 0.335]
      ],
      yellow
    )
    for (const v of [2.181, 2.276, 2.368]) {
      const a = v + start
      m.patch(
        'trim',
        [
          [point(0.004, 0.322, a), point(0.004, 0.322, a + 0.048)],
          [point(0.001, 0.335, a + 0.028), point(0.001, 0.335, a + 0.076)]
        ],
        yellow
      )
    }
    ring(
      range(5, start + 0.94, start + 1.207),
      [
        [0.01, 0.277],
        [0.011, 0.289]
      ],
      yellow
    )
  }
}
