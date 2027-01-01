import { black, carbon, deep, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'
import { optics } from './car-prototype-optics.js'

export const outlet = {
  banks: [0.431],
  y: 0.521,
  z: 2.337,
  width: 1.04,
  height: 0.92,
  plate: [0.473, 2.296],
  glow: [0.718, 2.34]
}

// The first and last transverse seams reuse every deck and shoulder point.
// Return the leading edge around the corner before turning into the grille.
function surround(m, s, row, rear) {
  const d = rear ? 1 : -1
  const z = row.z
  const drop = rear ? 0.04 : 0.06
  const roll = (f, bend) => row.deck.map(([x, y]) => [x, y - f * drop, z + d * bend])
  const lip = roll(1, 0.032)
  m.patch(
    'paint',
    [row.deck, roll(0.047, 0.012), roll(0.17, 0.023), roll(0.43, 0.03), roll(0.747, 0.033), lip],
    carbon,
    true
  )
  const jaw = lip.map(([x, y]) => [x * (1 - 0.036 * x ** 4), y - 0.023, z + d * 0.009])
  m.patch('weave', [lip, jaw])
  const recess = jaw.map(([x, y]) => [x * (1 - 0.105 * x ** 4), y - 0.023, z - 0.012 * d])
  m.patch('trim', [jaw, recess, recess.map(([x]) => [x * 0.947, 0.124, z - 0.033 * d])], black)
  if (!rear) {
    // A closed crash structure runs right under the light cluster. Its
    // outboard wall joins the fender at the actual door return. Let the
    // upper intake lap over it before sweeping back under the central duct.
    const body = row.door.map(([x, y]) => {
      const t = (row.h - y) / (row.h - row.bottom)
      const floor = mix(0.417, 0.126, t)
      const p = (w, h, d) => [s * w, h, z - d]
      return [
        [x, y, z],
        [x, y - 0.016 * (1 - t), z - 0.028],
        [x - 0.004 * s, floor, z - 0.051],
        [x - 0.016 * s, floor, z - 0.073],
        [x - 0.071 * s, floor, z - 0.082],
        p(0.797, floor, 0.066),
        p(0.708, mix(0.411, 0.143, t), 0.06),
        p(0.65, mix(0.418, 0.141, t), 0.047),
        p(0.61, mix(0.417, 0.142, t), 0.039),
        p(0.575, mix(0.381, 0.145, t), -0.038)
      ]
    })
    m.patch('trim', body, deep, true)
    for (const cap of [body[0], body.at(-1)]) {
      const anchor = [0.787 * s, cap === body[0] ? 0.42 : 0.14, z + 0.015]
      m.patch('trim', [cap, cap.map(() => anchor)], deep)
    }
    return
  }
  const upright = row.door.map(([x, y]) => {
    const t = (row.h - y) / (row.h - row.bottom)
    const v = y - drop * (1 - t)
    const w = s * (0.052 + 0.012 * t)
    return [
      [x, y, z],
      [x, y - drop * 0.17 * (1 - t), z + d * 0.023],
      [x, v, z + d * 0.032],
      [x - w * 0.2, v - 0.003, z + d * 0.036],
      [x - w * 0.82, v - 0.011, z + d * 0.038],
      [x - w, v - 0.019, z + d * 0.021],
      [x - w * 0.94, v - 0.026, z - d * 0.033]
    ]
  })
  m.patch(
    'paint',
    upright.map(r => r.slice(0, 6)),
    carbon,
    true
  )
  m.patch(
    'trim',
    upright.map(r => r.slice(5)),
    black
  )
  for (const row of [upright[0], upright.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], black)
}

function nose(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  const floor = range(fine ? 36 : 14).map(t => {
    const x = 1.079 * t
    const z = -2.439 + 0.092 * t ** 7
    const h = 0.16 - 0.027 * Math.sin(Math.PI * t) ** 2 + 0.02 * t ** 12
    // A single closed section rolls around the outer tip. The part behind
    // the corner tucks beneath the fender, clear of the wheel cut.
    return [
      p(0.726 * t, 0.125, -1.918),
      p(0.941 * t, 0.129, -2.096),
      p(1.018 * t, 0.135, -2.21),
      p(x * 0.99, h, z + 0.042),
      p(x, h - 0.004, z + 0.014),
      p(x, h - 0.011, z),
      p(x, h - 0.03, z + 0.005),
      p(x * 0.99, h - 0.042, z + 0.046),
      p(1.018 * t, 0.104, -2.21),
      p(0.941 * t, 0.103, -2.096),
      p(0.726 * t, 0.108, -1.918)
    ]
  })
  m.patch('weave', floor, carbon, true)
  const tip = floor.at(-1)
  m.patch('trim', [tip.slice(0, 6), tip.slice(5).reverse()], deep)
  m.patch(
    'trim',
    floor.map(r => [r[0], r.at(-1)]),
    black
  )
  // A thin central crash pylon and two brake feeds carry the splitter.
  const bridge = range(fine ? 18 : 6, 0, 0.713).map(x => {
    const h = 0.32 + 0.048 * (1 - x / 0.74) ** 2 + 0.129 * (x / 0.74) ** 7
    return [p(x, h + 0.031, -2.302), p(x, h, -2.331), p(x, 0.16, -2.32), p(x, 0.125, -2.275)]
  })
  m.patch('trim', bridge, black, true)
  const strut = range(fine ? 10 : 4).map(t => {
    const x = 0.494 + 0.062 * t ** 2
    const y = 0.125 + 0.295 * t
    const z = -2.379 + 0.051 * t
    return [
      p(x - 0.016, y, -2.264),
      p(x - 0.014, y, z + 0.014),
      p(x - 0.006, y, z),
      p(x + 0.009, y, z),
      p(x + 0.015, y, z + 0.012),
      p(x + 0.026, y, -2.264)
    ]
  })
  m.patch('weave', strut, carbon, true)
  m.patch(
    'trim',
    range(6, 0, 0.126).map(u => [p(u, 0.139, -2.3), p(u, 0.155, -2.364), p(u, 0.368, -2.34)]),
    black
  )
  if (fine) {
    for (const y of [0.18, 0.216, 0.252, 0.288]) {
      m.patch(
        'trim',
        range(8, 0, 0.588).map(x => [p(x, y, -2.323), p(x, y + 0.006, -2.333), p(x, y + 0.01, -2.324)]),
        deep
      )
    }
    // Small recovery loop in the central recess.
    if (s > 0) {
      const loop = range(18, 0, tau).map(a =>
        range(6, 0, tau).map(q => {
          const r = 0.036 + 0.007 * Math.cos(q)
          return p(0.125 + r * Math.cos(a), 0.245 + r * Math.sin(a), -2.35 + 0.007 * Math.sin(q))
        })
      )
      m.patch('trim', loop, 0xff6605)
      bar(m, p(0.125, 0.245, -2.292), p(0.125, 0.277, -2.35), 0.009, steel)
    }
  }
  // Upturned diveplane with positive thickness and a rounded leading edge.
  const vane = range(fine ? 20 : 7).map(t => {
    // Round the leading tip into the black return on the light pod.
    const x = 0.794 + 0.308 * Math.sin(t * 1.75)
    const y = 0.22 + 0.021 * t + 0.105 * t * t
    const z = -2.39 + 0.406 * t ** 1.851
    const v = 0.06 * Math.sin(Math.PI * t)
    const root = 0.785 + 0.125 * t
    return [
      p(root, y + 0.007, z + 0.066),
      p(mix(root, x, 0.74), y + 0.003, z - v * 0.47),
      p(x - 0.009, y + 0.013, z - v * 0.89),
      p(x, y + 0.016, z - v),
      p(x, y + 0.004, z - v),
      p(x - 0.013, y - 0.003, z - v * 0.89),
      p(root, y - 0.011, z + 0.066)
    ]
  })
  m.patch(
    'paint',
    vane.map(r => r.slice(0, 4)),
    carbon,
    true
  )
  m.patch(
    'weave',
    vane.map(r => r.slice(3)),
    carbon,
    true
  )
  for (const ring of [vane[0], vane.at(-1)]) m.patch('trim', [ring, ring.map(() => ring[0])], deep)
}

function tail(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  // Closed carbon return, slotted heat grille, then the light bar and
  // its rolled lower surround. No doubled surfaces under the brake LEDs.
  const back = range(fine ? 36 : 12).map(t => {
    const x = 0.934 * t,
      y = 0.705 + 0.034 * Math.sin(2.86 * t) - 0.068 * t ** 9,
      z = 2.323 - 0.011 * t
    const q = (dy, dz) => p(x, y + dy, z + dz)
    return [
      q(0.046, -0.081),
      q(0.042, -0.023),
      q(0.035, -0.008),
      q(0.025, -0.004),
      q(0.016, 0.003),
      q(0.005, 0.006),
      q(-0.007, 0.007),
      q(-0.019, 0.004),
      q(-0.027, -0.003),
      q(-0.041, -0.007),
      q(-0.054, -0.028),
      q(-0.056, -0.048),
      p(x * (1 - 0.064 * t ** 8), 0.417, 2.27),
      p(x * (1 - 0.067 * t ** 8), 0.369, 2.286),
      p(x * (1 - 0.128 * t ** 8), 0.168, 2.276)
    ]
  })
  const part = (k, a, b, col) =>
    m.patch(
      k,
      back.map(r => r.slice(a, b + 1)),
      col,
      true
    )
  part('weave', 0, 2)
  part('glass', 2, 4)
  part('lamp', 4, 8)
  part('glass', 8, 10)
  part('weave', 10, 11)
  part('trim', 11, 14, deep)
  m.patch('trim', [back.at(-1), back.at(-1).map(([x, y]) => [x, y, 2.198])], black)
  if (fine) {
    for (let i = 0; i < 16; i++) {
      const x = 0.538 + 0.021 * i
      const top = 0.632 - 0.027 * (x / 0.95) ** 8
      m.patch(
        'trim',
        range(4).map(t => [
          p(x, 0.39 + t * (top - 0.39), 2.269),
          p(x + 0.004, 0.39 + t * (top - 0.39), 2.285),
          p(x + 0.008, 0.39 + t * (top - 0.39), 2.282)
        ]),
        black
      )
    }
  }
  // Plate recess and rain light are joined to the rear wall, set back
  // from the luminous faces so a driver's lettering never flickers.
  m.solid(
    'trim',
    [p(0, 0.391, 2.292), p(0.23, 0.391, 2.292), p(0.23, 0.555, 2.292), p(0, 0.555, 2.292)],
    [0, 0, -0.068],
    black
  )
  m.solid(
    'trim',
    [p(0, 0.199, 2.331), p(0.075, 0.199, 2.331), p(0.075, 0.353, 2.331), p(0, 0.353, 2.331)],
    [0, 0, -0.086],
    black
  )
  for (let i = 0; i < 5; i++) {
    const y = 0.214 + i * 0.028
    m.patch('lamp', [
      [p(0, y, 2.333), p(0.056, y, 2.333)],
      [p(0, y + 0.017, 2.333), p(0.056, y + 0.017, 2.333)]
    ])
  }
}

export function ends(m, s, fine, skin) {
  surround(m, s, skin[0], false)
  surround(m, s, skin.at(-1), true)
  nose(m, s, fine)
  optics(m, s, fine, skin)
  tail(m, s, fine)
}
export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    // Central venturi tunnels and full-depth strakes under the tail.
    const floor = range(fine ? 18 : 8).map(t => {
      const y = 0.195 + 0.143 * Math.sin(Math.PI * t) ** 2
      return [
        p(t * 0.815, 0.163, 1.805),
        p(t * 0.844, y, 2.328),
        p(t * 0.848, y - 0.029, 2.338),
        p(t * 0.822, 0.137, 1.834)
      ]
    })
    m.patch('weave', floor)
    // Taper the outer two strakes into the throat of the tunnel and
    // keep the lower lip underneath the full width of the heatshield.
    for (const x of [0.083, 0.26, 0.585, 0.801]) {
      const tip = 0.184 + 0.145 * Math.sin((x * Math.PI) / 0.84) ** 2
      m.solid(
        'weave',
        [
          p(x * 0.91, 0.108, 1.904),
          p(x, 0.096, 2.35),
          p(x, tip - 0.025, 2.35),
          p(x, tip, 2.308),
          p(x * 0.92, 0.179, 1.859)
        ],
        [0.014 * s, 0, 0]
      )
    }
    const pipe = range(fine ? 44 : 12, 0, tau).map(a => {
      const at = (r, z) => p(outlet.banks[0] + Math.sin(a) * r, outlet.y + Math.cos(a) * r * 0.86, z)
      return [at(0.083, 2.25), at(0.078, 2.349), at(0.066, 2.349), at(0.058, 2.259), at(0, 2.256)]
    })
    m.patch(
      'trim',
      pipe.map(a => a.slice(0, 2)),
      steel
    )
    m.patch(
      'trim',
      pipe.map(a => a.slice(1, 3)),
      silver
    )
    m.patch(
      'trim',
      pipe.map(a => a.slice(2)),
      black
    )
    if (fine) bar(m, p(0.578, 0.269, 2.311), p(0.838, 0.418, 2.262), 0.009, steel)
  }
}

// Ten forked forged spokes around a deep, single-nut centre.
export function spokes(m, polar, traffic) {
  const fine = !traffic
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    for (const s of [-1, 1]) {
      const blade = (x, r, t, w) =>
        [-1, -0.762, 0.782, 1].map(v => polar(x - (Math.abs(v) === 1 ? 0.018 : 0), r, a + s * t + w * v))
      const rails = [
        blade(-0.026, 0.071, 0.062, 0.12),
        blade(-0.004, 0.168, 0.019, 0.065),
        blade(0.002, 0.202, 0.04, 0.048),
        blade(0.006, 0.283, 0.129, 0.041)
      ]
      m.rim(fine ? rails : [rails[0], rails[1], rails[3]], 0xa4aaab, 0.805)
    }
  }
  const rim = range(fine ? 42 : 20, 0, tau).map(a => [
    polar(0.009, 0.281, a),
    polar(0.011, 0.27, a),
    polar(-0.009, 0.268, a)
  ])
  m.rim(rim, 0xd7c795, 1.06)
  if (fine)
    m.patch(
      'trim',
      range(12, 0, tau).map(a => [polar(0.002, 0.053, a), polar(0.007, 0.043, a)]),
      0xe4a10e
    )
}
