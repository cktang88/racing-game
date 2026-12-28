// Brina's rear opening runs from the front of each quarter lamp down to
// the boot sill. The lamp outer halves stay with the fenders as it opens.
import { MathUtils } from 'three'
import {
  lensTint,
  section,
  deckRail,
  doorPoint,
  deep,
  black,
  silver,
  steel,
  carbon,
  mix,
  range,
  loft,
  tau
} from './car-curves.js'
import { crest } from './car-estate-face.js'

const { smoothstep } = MathUtils
const { sin, cos, abs } = Math
const oxblood = 0x510816

export const outlet = {
  banks: [0.512, 0.691],
  y: 0.313,
  z: 2.294,
  width: 1.007,
  height: 1.012,
  plate: [0.596, 2.292],
  glow: [0.855, 2.327]
}

const drop = x => smoothstep(x, 0.792, 0.991)
const bumper = x => 2.307 + 0.014 * x - 0.046 * drop(x)

// Cast ledges run around the registration recess. A camera sits between
// two pale numberplate lamps. Their trim conducts the highlight into the
// curved corners of the surround.
function registration(m, s, detailed) {
  const [h, z] = outlet.plate
  const p = (x, y, d) => [s * x, h + y, z + d]
  for (const k of [-1, 1]) {
    const arc = detailed
      ? [
          [0, 0],
          [0.185, 0],
          [0.214, 0.002],
          [0.227, 0.008],
          [0.233, 0.018],
          [0.233, 0.043],
          [0.233, 0.08]
        ]
      : [
          [0, 0],
          [0.217, 0],
          [0.233, 0.018],
          [0.233, 0.08]
        ]
    const frame = arc.map(([x, y]) => {
      const t = smoothstep(x, 0.209, 0.232)
      const at = (w, d) => p(x - w * t, (0.08 - y - w * (1 - t)) * k, d)
      return [at(-0.011, -0.039), at(-0.006, -0.008), at(-0.002, 0.001), at(0.01, 0.001), at(0.016, -0.008)]
    })
    m.patch(
      'trim',
      frame.map(r => r.slice(0, 3)),
      deep
    )
    m.patch(
      'trim',
      frame.map(r => r.slice(2, 4)),
      steel
    )
    m.patch(
      'trim',
      frame.map(r => r.slice(3)),
      deep
    )
  }
  if (!detailed) return
  m.patch(
    'trim',
    [
      [p(0.069, 0.076, 0.002), p(0.132, 0.076, 0.002)],
      [p(0.075, 0.082, 0.004), p(0.13, 0.082, 0.004)]
    ],
    0xdcd7bc
  )
  const eye = (r, d) => range(9, -Math.PI / 2, Math.PI / 2).map(t => p(r * cos(t), 0.083 + r * sin(t), d))
  m.patch('glass', [eye(0.014, 0), eye(0.012, 0.013), eye(0.009, 0.016), eye(0, 0.012)])
  m.patch('trim', [eye(0.004, 0.015), eye(0, 0.017)], 0x85abbd)
}

// Each light has two guides meeting on the outside edge. The movable
// half ends at the liftgate seam. The chevrons sit behind a smoked lens.
function optics(m, s, detailed) {
  const point = (x, y, d) => [s * x, y, bumper(x) + d]
  const light = curve =>
    m.patch(
      'lamp',
      loft(curve, detailed ? 3 : 1).map(([x, y, w]) =>
        (detailed ? [-1, -0.62, 0, 0.62, 1] : [-1, 0, 1]).map(t =>
          point(x, y + w * t, 0.004 + 0.009 * (1 - t * t))
        )
      )
    )
  const edge = curve =>
    m.patch(
      'trim',
      loft(curve, detailed ? 3 : 1).map(([x, y]) => [
        point(x, y - 0.005, -0.003),
        point(x, y + 0.003, 0.002),
        point(x, y + 0.005, -0.009)
      ]),
      steel
    )

  // A dark, satin-finished bridge sits high on the boot. The bright
  // outline stops short of the badge. The centre is never a light bar.
  const trim = range(detailed ? 18 : 6, 0, 0.659)
  m.patch(
    'glass',
    trim.map(x => {
      const taper = smoothstep(x, 0.256, 0.517)
      return [
        point(x, 0.941, -0.006),
        point(x, 0.923, -0.004),
        point(x, 0.89 - 0.019 * taper, -0.006),
        point(x, 0.859 - 0.039 * taper, -0.009),
        point(x, 0.821 - 0.057 * taper, -0.015)
      ]
    })
  )
  edge([
    [0.073, 0.887],
    [0.189, 0.886],
    [0.295, 0.887],
    [0.351, 0.888]
  ])
  const lens = (a, b) => {
    const xs = range(13, a, b)
    const rib = xs.map(x => {
      const t = smoothstep(x, 0.261, 0.463)
      const u = smoothstep(x, 0.699, 0.99)
      const top = 0.898 + 0.032 * t - 0.011 * u
      const bottom = 0.881 - 0.109 * t - 0.005 * u
      const p = (k, d) => point(x, mix(top, bottom, k), d)
      return [p(0, -0.005), p(0.052, 0.012), p(0.214, 0.019), p(0.759, 0.019), p(0.952, 0.013), p(1, -0.004)]
    })
    m.patch('canopy', rib, lensTint)
    m.patch(
      'trim',
      rib.map(r => r.slice(0, 2)),
      oxblood
    )
    m.patch(
      'trim',
      rib.map(r => r.slice(4)),
      oxblood
    )
    m.patch(
      'trim',
      xs.map(x => {
        const t = smoothstep(x, 0.27, 0.435)
        return [point(x, 0.887 - 0.008 * t, 0.006), point(x, 0.887 - 0.002 * t, 0.005)]
      }),
      0x771020
    )
  }
  if (detailed) {
    lens(0.264, 0.659)
    lens(0.672, 0.991)
  }
  light([
    [0.27, 0.889, 0.002],
    [0.338, 0.89, 0.006],
    [0.425, 0.891, 0.008],
    [0.654, 0.892, 0.011]
  ])
  light([
    [0.676, 0.893, 0.011],
    [0.797, 0.895, 0.012],
    [0.841, 0.89, 0.013],
    [0.885, 0.851, 0.016],
    [0.915, 0.843, 0.018],
    [0.991, 0.842, 0.019]
  ])
  // Each slanted cell has a dull return and a bright optical face.
  // Five columns across the width give the brake shader a white core.
  const cell = (x, base, height, w) => {
    const blade = range(detailed ? 3 : 1).map(t => {
      const dx = x + 0.028 * t + 0.009 * sin(Math.PI * t)
      const y = base + t * height
      const half = w * (0.48 + 0.13 * sin(Math.PI * t))
      const p = (k, d) => point(dx + k * half, y, d)
      return [p(-1.34, -0.014), p(-1, 0.002), p(-0.57, 0.005), p(0, 0.007), p(0.54, 0.006), p(1, 0.002)]
    })
    if (detailed)
      m.patch(
        'trim',
        blade.map(r => r.slice(0, 2)),
        oxblood
      )
    m.patch(
      'lamp',
      blade.map(r => (detailed ? r.slice(1) : [r[1], r[3], r[5]]))
    )
  }
  for (const [i, x] of [0.341, 0.393, 0.449, 0.505, 0.561, 0.617, 0.691, 0.748, 0.805].entries()) {
    const t = smoothstep(i, 0, 2.8)
    cell(x, 0.851 - 0.05 * t, 0.016 + 0.048 * t, 0.015 + 0.015 * t)
  }
  if (detailed) {
    for (const [x0, x1] of [
      [0.404, 0.658],
      [0.675, 0.859]
    ]) {
      m.patch(
        'trim',
        range(9, x0, x1).map(x => [point(x, 0.787, 0.002), point(x, 0.791, 0.005)]),
        0x770b1c
      )
    }
    // The dark red background surrounds the end of the guide where
    // a pair of concentric light pipes turn into the quarter panel.
    for (const y of [0.794, 0.809, 0.879, 0.895]) {
      m.patch(
        'trim',
        range(6, 0.917, 0.99).map(x => [point(x, y, -0.003), point(x, y + 0.008, 0.003)]),
        0x9d0a1d
      )
    }
  }
  crest(m, (x, h, d) => point(x, 0.888 + h, d + 0.024), 0, 0, 0.154)
}

function rearMarks(m, s, detailed) {
  const p = (x, y, d) => [s * x, y, bumper(x) + d]
  if (!detailed) return
  // Outer edges of the liftgate and its sill.
  const gap = [
    [0.731, 1.011, -0.045],
    [0.701, 0.986, -0.007],
    [0.679, 0.961, 0.009],
    [0.668, 0.93, 0.012],
    [0.665, 0.913, 0.021],
    [0.664, 0.86, 0.024],
    [0.664, 0.816, 0.02],
    [0.661, 0.763, 0.009],
    [0.657, 0.739, 0.007],
    [0.647, 0.698, 0.001],
    [0.635, 0.676, -0.008],
    [0.587, 0.545, -0.007],
    [0.575, 0.522, -0.004],
    [0.562, 0.515, -0.005],
    [0.548, 0.511, -0.003]
  ]
  m.patch(
    'trim',
    gap.map(([x, y, d]) => [p(x - 0.003, y + 0.001, d), p(x + 0.004, y - 0.001, d)]),
    deep
  )
  const lip = range(16, 0, 0.551)
  m.patch(
    'trim',
    lip.map(x => {
      const drop = smoothstep(x, 0.49, 0.551)
      const d = -0.004 - 0.029 * (1 - smoothstep(x, 0.226, 0.377))
      return [p(x, 0.512 + 0.003 * drop, d), p(x, 0.502 + 0.006 * drop, d + 0.004)]
    }),
    deep
  )
  for (const x of [0.348, 0.752]) {
    const circle = (r, d) => range(13, 0, tau).map(t => p(x + r * cos(t), 0.463 + r * sin(t), d))
    m.patch('trim', [circle(0.013, 0.021), circle(0.011, 0.032), circle(0.009, 0.032)], carbon)
    m.patch('trim', [circle(0.009, 0.032), circle(0, 0.032)], steel)
  }
}

// A short carbon kicker breaks the reflection at the base of the
// backlight. Its split rear lip follows the crease above the lamps.
function kicker(m, s, detailed) {
  const shape = range(detailed ? 23 : 9, 0, 0.69).map(x => {
    const ramp = smoothstep(x, 0.273, 0.426) - smoothstep(x, 0.578, 0.686)
    const tip = smoothstep(x, 0.632, 0.692)
    const h = 0.034 + 0.024 * ramp - 0.022 * tip
    const edge = 2.302 - 0.059 * tip + 0.017 * ramp
    const p = (y, z) => [s * x, y - 0.015 * x * x, z]
    return [
      p(0.99, 2.178),
      p(1.019, 2.19),
      p(1.029, 2.236),
      p(1.011 + h, edge - 0.023),
      p(1.01 + h, edge - 0.003),
      p(1.006 + h, edge + 0.001),
      p(0.997 + h, edge - 0.001),
      p(1.009, edge - 0.017),
      p(0.991, edge - 0.042),
      p(0.99, 2.178)
    ]
  })
  m.patch(
    'weave',
    shape.map(row => row.slice(0, 5))
  )
  m.patch(
    'trim',
    shape.map(row => row.slice(4, 6)),
    steel
  )
  m.patch(
    'weave',
    shape.map(row => row.slice(5))
  )
  const cap = shape.at(-1)
  m.patch('weave', [cap, cap.map(() => cap[1])])
}

export function tail(m, s, detailed, row) {
  const points = range(detailed ? 34 : 15, 0, 0.991)
  const ribs = points.map(x => {
    const edge = drop(x)
    const plate = 1 - smoothstep(x, 0.232, 0.367)
    const notch = smoothstep(x, 0.308, 0.467) * (1 - 0.48 * smoothstep(x, 0.74, 0.957))
    const y = 0.949 - 0.017 * edge
    const lower = 0.754 - 0.006 * edge + 0.052 * (1 - smoothstep(x, 0.257, 0.427))
    const at = (h, d) => {
      const turn = smoothstep(x, 0.781, 0.991) * (1 - smoothstep(h, 0.663, 0.753))
      const u = x - 0.071 * turn
      return [s * u, h, bumper(u) + d]
    }
    return [
      at(1.003 - 0.048 * edge, -0.042),
      at(y + 0.037 - 0.022 * edge, -0.014),
      at(y + 0.012 - 0.004 * edge, 0.005),
      at(y, 0),
      at(y - 0.008, -0.014),
      at(y - 0.019, -0.043),
      at(lower + 0.017, -0.041),
      at(lower, -0.009),
      at(lower - 0.015, 0.001),
      at(0.693 - 0.013 * edge, -0.006 - 0.021 * plate),
      at(0.677 - 0.031 * edge, -0.013 - 0.045 * plate),
      at(0.512, -0.011 - 0.041 * plate),
      at(0.5, -0.011 - 0.031 * plate),
      at(0.486, 0.012),
      at(0.463, 0.029),
      at(0.413 + 0.046 * notch, 0.027),
      at(0.389 + 0.061 * notch, 0.019),
      at(0.385 + 0.06 * notch, 0.002),
      at(0.345 + 0.083 * notch, -0.015),
      at(0.317 + 0.083 * notch, -0.052),
      at(0.253 + 0.058 * notch, -0.106),
      at(0.147, -0.078)
    ]
  })
  const band = (material, start, end, dye) => {
    const index = (m.batches.get(material)?.points.length ?? 0) / 3
    m.patch(
      material,
      ribs.map(r => r.slice(start, end + 1)),
      dye
    )
    return index + (ribs.length - 1) * (end - start + 1)
  }
  band('paint', 0, 3)
  if (detailed) band('glass', 3, 7)
  else
    m.patch(
      'glass',
      ribs.map(r => [r[3], r[5], r[7]])
    )
  const quarterTop = band('paint', 7, 12)
  const quarterBase = band('paint', 12, 17)
  band('weave', 17, 19)
  band('trim', 19, 21, black)
  const cap = ribs.at(-1)
  m.bridge(
    deckRail(row, detailed),
    ribs.map(r => r[0])
  )
  // The crown of the bumper sweeps into the original side panel. The
  // carbon lip turns down below the painted corner by the rear wheel.
  const body = m.batches.get('paint').lofts.find(l => l.door === s)
  const side = range(body.width - 1).map(t => doorPoint(row, t))
  const cut = side.findLastIndex(p => p[1] >= 0.311)
  const edge = cap.map(([, y], i) => {
    const lower = smoothstep(i, 16, 21)
    const h = i > 17 ? mix(side[cut][1], row.bottom, lower) : y
    return doorPoint(row, MathUtils.clamp((row.h - h) / (row.h - row.bottom), 0, 1))
  })
  edge[17] = side[cut]
  const turn = (i, t) => {
    const [x, y, z] = cap[i],
      [u, v, w] = edge[i]
    const lift = 0.042 * smoothstep(i, 11, 14) * (1 - smoothstep(i, 15, 20))
    const c = 1 - t
    return [
      mix(x, u, 1 - c * c * (1 + 0.12 * t)) + s * t * c * (lift + 0.034),
      mix(y, v, t * t),
      mix(z, w, t * t) - 0.019 * t * c
    ]
  }
  const wrap = range(detailed ? 5 : 2, 0, 0.84).map(t => cap.map((_, i) => turn(i, t)))
  const panel = (first, start, end) => {
    const offset = m.batches.get('paint').points.length / 3
    m.patch(
      'paint',
      wrap.map(r => r.slice(start, end + 1))
    )
    const width = end - start + 1
    for (let i = 0; i < width; i++) m.stitch(first + i, offset + i)
    return offset + (wrap.length - 1) * width
  }
  const upper = panel(quarterTop + 1, 8, 12)
  const lower = panel(quarterBase, 12, 17)
  // Stitch to the exact side vertices. A loft sample between them
  // will drift on the curve after the rear corners have been tucked.
  const flank = [...cap.slice(0, 8), ...wrap.at(-1).slice(8, 18)]
  const offset = m.bridge(flank, side.slice(0, cut + 1), p => -p[1])
  const door = body.offset + (body.height - 1) * body.width
  for (let i = 0; i <= cut; i++) m.stitch(door + i, offset + flank.length + i)
  for (let i = 8; i <= 17; i++) m.stitch(i < 12 ? upper + i - 8 : lower + i - 12, offset + i)
  m.patch(
    'weave',
    [...wrap, edge].map(r => r.slice(17))
  )
  if (detailed) {
    const joint = range(12, 1.867, row.z).map(z => {
      const q = section(z, s, m.body, m.trike)
      const rise = (z - 1.872) * 0.166
      const p = h => doorPoint(q, (q.h - h - rise) / (q.h - q.bottom), 0.005)
      return [p(0.596), p(0.601)]
    })
    // Across the corner the panel gap meets the foot of the lamp.
    for (const t of range(6).slice(1)) {
      const p = (offset, d) => [s * (0.971 + 0.023 * t + offset), 0.662 + t * 0.086, 2.264 + 0.012 * t + d]
      joint.push([p(0.003, 0.005), p(-0.002, 0.007)])
    }
    m.patch('trim', joint, carbon)
  }
  kicker(m, s, detailed)
  quarter(m, s, detailed)
  if (detailed) badge(m, s)
  optics(m, s, detailed)
  registration(m, s, detailed)
  rearMarks(m, s, detailed)
}

// Follow the folded flank when the light guide wraps around the corner.
// Crossing the shoulder changes which panel provides the outside surface.
function quarter(m, s, detailed) {
  const skin = (z, y, out = 0) => {
    const row = section(z, s, m.body, m.trike)
    if (y <= row.h) return doorPoint(row, (row.h - y) / (row.h - row.bottom), out)
    const i = Math.max(
      0,
      row.arc.findLastIndex(p => p[1] > y)
    )
    const [a, u] = row.arc[i],
      [b, v] = row.arc[i + 1]
    return [mix(a, b, MathUtils.clamp((y - u) / (v - u), 0, 1)) + s * out, y, z]
  }
  const zs = range(detailed ? 12 : 6, 2.251, 2.005)
  const end = (z, t, d = 0) => {
    const k = (2.251 - z) / 0.246
    const w = 1 - smoothstep(k, 0.468, 1)
    const y = 0.84 + 0.074 * smoothstep(k, 0.452, 1) + (0.099 * t - 0.004) * w
    return skin(z, y, d)
  }
  const housing = zs.map(z => [
    end(z, 1, -0.011),
    end(z, 0.99, 0.009),
    end(z, 0.896, 0.014),
    end(z, 0.786, 0.014),
    end(z, 0.509, 0.013),
    end(z, -0.772, 0.013),
    end(z, -0.86, 0.007),
    end(z, -0.96, -0.013)
  ])
  const x = 0.991
  const join = (y, d) => [s * x, y, bumper(x) + d]
  housing.unshift([
    join(0.934, -0.014),
    join(0.926, -0.005),
    join(0.92, 0.001),
    join(0.908, 0.001),
    join(0.884, 0.001),
    join(0.761, 0),
    join(0.757, -0.009),
    join(0.745, 0.002)
  ])
  m.patch('glass', housing)
  const feed = zs.map(z => {
    const turn = smoothstep(2.251 - z, 0.029, 0.125)
    return [-1, -0.543, 0, 0.543, 1].map(t => end(z, 0.052 + 0.494 * turn + 0.181 * t, 0.019))
  })
  feed.unshift([-1, -0.543, 0, 0.543, 1].map(t => join(0.842 + 0.019 * t, 0.004 + 0.009 * (1 - t * t))))
  m.patch('lamp', feed)
  const base = zs.slice(0, detailed ? 8 : 5).map(z => {
    const turn = smoothstep(2.251 - z, 0.058, 0.145)
    return [-1, 0, 1].map(t => end(z, -0.58 + turn * 1.11 + t * 0.101, 0.019))
  })
  m.patch('lamp', base)
  if (detailed) {
    m.patch(
      'canopy',
      zs.map(z => [end(z, 0.943, 0.013), end(z, 0.67, 0.028), end(z, 0.043, 0.025), end(z, -0.849, 0.013)]),
      lensTint
    )
    m.patch(
      'trim',
      zs.map(z => [end(z, 0.8, 0.017), end(z, 0.848, 0.017)]),
      steel
    )
  }
}

// The badge is built from short folded metal strokes. Read the inlaid
// lettering left to right when looking at the car from behind.
function badge(m, s) {
  const letters = {
    B: [
      [
        [0, 0],
        [0, 1],
        [0.66, 1],
        [0.811, 0.859],
        [0.811, 0.637],
        [0.662, 0.51],
        [0.032, 0.51]
      ],
      [
        [0.659, 0.51],
        [0.844, 0.37],
        [0.844, 0.16],
        [0.67, 0],
        [0, 0]
      ]
    ],
    R: [
      [
        [0, 0],
        [0, 1],
        [0.68, 1],
        [0.84, 0.847],
        [0.84, 0.625],
        [0.672, 0.493],
        [0, 0.493]
      ],
      [
        [0.374, 0.485],
        [0.839, 0]
      ]
    ],
    I: [
      [
        [0, 0],
        [0, 1]
      ]
    ],
    N: [
      [
        [0, 0],
        [0, 1],
        [0.826, 0],
        [0.826, 1]
      ]
    ],
    A: [
      [
        [0, 0],
        [0.349, 1],
        [0.524, 1],
        [0.873, 0]
      ],
      [
        [0.138, 0.354],
        [0.726, 0.354]
      ]
    ],
    S: [
      [
        [0.823, 0.938],
        [0.72, 1],
        [0.154, 1],
        [0, 0.857],
        [0, 0.631],
        [0.132, 0.519],
        [0.718, 0.483],
        [0.826, 0.387],
        [0.826, 0.126],
        [0.686, 0],
        [0.11, 0],
        [0, 0.084]
      ]
    ]
  }
  const lettering = (name, x, y, size) => {
    let left = x
    const p = (u, v, z) => [
      left + size * (u + 0.205 * v),
      y + v * size,
      bumper(abs(left + size * (u + 0.205 * v))) + z
    ]
    for (const glyph of name) {
      for (const path of letters[glyph]) {
        for (let i = 1; i < path.length; i++) {
          const [a, b] = path[i - 1],
            [c, d] = path[i]
          const length = Math.hypot(d - b, c - a)
          const shape = (w, z) => [
            [
              p(a + (w * (d - b)) / length, b - (w * (c - a)) / length, z),
              p(a - (w * (d - b)) / length, b + (w * (c - a)) / length, z)
            ],
            [
              p(c + (w * (d - b)) / length, d - (w * (c - a)) / length, z),
              p(c - (w * (d - b)) / length, d + (w * (c - a)) / length, z)
            ]
          ]
          m.patch('trim', shape(0.153, -0.002), deep)
          m.patch('trim', shape(0.091, 0.002), silver)
        }
      }
      left += size * (glyph === 'I' ? 0.457 : 1.189)
    }
  }
  if (s < 0) lettering('BRINA', -0.533, 0.579, 0.041)
  else {
    lettering('RS', 0.42, 0.575, 0.052)
    for (let i = 0; i < 3; i++) {
      const x = 0.325 + 0.024 * i
      const p = (u, v) => [x + u + 0.024 * v, 0.572 + 0.05 * v, bumper(x + u + 0.024 * v)]
      m.patch(
        'trim',
        [
          [p(0, 0), p(0.019, 0)],
          [p(0, 1), p(0.019, 1)]
        ],
        [0x510816, 0xb32e1d, 0xd31a0e][i]
      )
    }
  }
}

// The exhaust, heat shield and lower vane pack are one assembly in final
// chassis space. The plume outlet and rolled lip share the same centre.
function exhaust(m, s, x, detailed) {
  const { y, z } = outlet
  const angles = range(detailed ? 32 : 12, 0, tau)
  const at = (a, r, d) => {
    const u = 0.068 * r * cos(a),
      v = 0.068 * r * sin(a)
    return [s * (x + u), y + v, z + d + 0.151 * v - 0.12 * u]
  }
  const wall = (finish, steps, c) =>
    m.patch(
      finish,
      angles.map(a => steps.map(([r, d]) => at(a, r, d))),
      c
    )
  // Thin rolled lip in a larger carbon sleeve. The warm heat tint
  // stops short of the polished edge. The bore stays dark on boost.
  wall(
    'weave',
    detailed
      ? [
          [1.176, -0.113],
          [1.185, -0.067],
          [1.186, -0.018],
          [1.162, -0.009],
          [1.119, -0.009],
          [1.064, -0.021],
          [1.044, -0.067]
        ]
      : [
          [1.169, -0.113],
          [1.186, -0.017],
          [1.151, -0.009],
          [1.056, -0.022]
        ]
  )
  if (detailed) {
    wall(
      'trim',
      [
        [1.122, -0.009],
        [1.086, -0.012],
        [1.043, -0.01]
      ],
      0x896760
    )
    wall(
      'trim',
      [
        [1.043, -0.01],
        [1.016, -0.003],
        [1.001, 0]
      ],
      steel
    )
    wall(
      'trim',
      [
        [1.001, 0],
        [0.963, -0.001],
        [0.949, -0.003]
      ],
      0x91a1b2
    )
    wall(
      'trim',
      [
        [0.949, -0.003],
        [0.918, -0.006],
        [0.89, -0.014],
        [0.883, -0.023]
      ],
      carbon
    )
    wall(
      'trim',
      [
        [0.899, -0.014],
        [0.876, -0.017],
        [0.868, -0.022]
      ],
      steel
    )
    for (const a of range(22, 0, tau).slice(1))
      m.patch(
        'trim',
        [a - 0.052, a + 0.052].map(t => [at(t, 0.906, -0.012), at(t, 0.931, -0.005)]),
        deep
      )
  } else
    wall(
      'trim',
      [
        [1.059, -0.025],
        [1.012, 0],
        [0.921, -0.004]
      ],
      steel
    )
  wall(
    'trim',
    [
      [detailed ? 0.871 : 0.926, detailed ? -0.021 : -0.004],
      [0.834, -0.049],
      [0.797, -0.072],
      [0, -0.084]
    ],
    black
  )
}

function shield(m, s, detailed) {
  // One pressed surround lets the two sleeves sit clear of the tray.
  // The top rolls under the bumper. The bottom of the oval leans back
  // onto the carbon diffuser, with a narrow machined return.
  const [a, b] = outlet.banks
  const center = (a + b) / 2
  const arc = []
  const ring = detailed ? 14 : 6
  for (const [x, start] of [
    [b, -0.25],
    [a, 0.25]
  ])
    for (const t of range(ring, start, start + 0.5)) {
      const u = cos(t * tau),
        v = sin(t * tau)
      const p = (r, d) => {
        const w = x + u * r
        return [s * w, outlet.y + r * v, outlet.z + d - 0.12 * (w - center) - 0.148 * v * r]
      }
      arc.push([
        p(0.119, -0.067),
        p(0.11, -0.014),
        p(0.106, -0.008),
        p(0.103, -0.006),
        p(0.101, -0.008),
        p(0.096, -0.02),
        p(0.093, -0.095)
      ])
    }
  arc.push(arc[0])
  if (detailed) {
    m.patch(
      'weave',
      arc.map(r => r.slice(0, 3))
    )
    m.patch(
      'trim',
      arc.map(r => r.slice(2, 4)),
      steel
    )
    m.patch(
      'trim',
      arc.map(r => r.slice(3)),
      deep
    )
  } else
    m.patch(
      'weave',
      arc.map(r => [r[0], r[2], r[5], r[6]])
    )
  const back = arc.map(r => r.at(-1))
  m.patch('trim', [back, back.map(() => [s * center, outlet.y, outlet.z - 0.108])], black)
}

function tray(m, s, detailed) {
  const stations = range(detailed ? 16 : 6, 0, 0.826)
  const profile = stations.map(x => {
    const edge = smoothstep(x, 0.716, 0.809)
    const rise = smoothstep(x, 0.266, 0.433)
    const z = 2.37 - 0.04 * rise - 0.044 * edge
    const at = (y, d) => [s * x, y, z + d]
    const h = 0.182 + 0.001 * rise + 0.006 * edge
    return [
      at(0.333 + 0.094 * rise, -0.174),
      at(0.282, -0.156),
      at(h + 0.026, -0.068),
      at(h + 0.007, -0.021),
      at(h, -0.008),
      at(h - 0.021, 0),
      at(h - 0.033, -0.012),
      at(h - 0.045, -0.05),
      at(0.144, -0.475)
    ]
  })
  m.patch(
    'trim',
    profile.map(r => r.slice(0, 3)),
    black
  )
  m.patch(
    'weave',
    profile.map(r => (detailed ? r.slice(2, 5) : [r[2], r[4]]))
  )
  m.patch(
    'weave',
    profile.map(r => (detailed ? r.slice(5) : [r[5], r[6], r[8]]))
  )
  m.patch(
    'trim',
    profile.map(r => r.slice(4, 6)),
    carbon
  )
  m.patch('weave', [profile.at(-1), profile.at(-1).map(() => profile.at(-1)[0])])

  for (const x of [0.093, 0.269, 0.361]) {
    const t = smoothstep(x, 0.259, 0.359)
    const at = (k, y, z) => [s * (x + 0.022 * t * k), y, z]
    const fin = [
      at(0, 0.186, 2.069),
      at(0, 0.291 + 0.039 * t, 2.229),
      at(0.09, 0.298 + 0.047 * t, 2.29 - 0.017 * t),
      at(0.64, 0.192 + 0.036 * t, 2.359 - 0.049 * t),
      at(1, 0.141 + 0.031 * t, 2.378 - 0.048 * t),
      at(1, 0.128 + 0.021 * t, 2.36 - 0.049 * t),
      at(1, 0.126 + 0.02 * t, 2.283),
      at(0, 0.147, 2.026)
    ]
    if (detailed) m.solid('weave', fin, [s * 0.015, 0, 0])
    else
      m.patch('weave', [
        [fin[1], fin[2], fin[3], fin[4]],
        [fin[7], fin[7], fin[6], fin[5]]
      ])
    if (detailed)
      m.patch(
        'trim',
        [fin.slice(2, 6), fin.slice(2, 6).map(([a, b, c]) => [a + s * 0.015, b + 0.001, c + 0.002])],
        carbon
      )
  }
}

// Reflector blades sit in cooling slots cut into the outer corners.
// They turn inboard with the top edge of the exhaust frame.
function reflector(m, s, detailed) {
  const rows = range(detailed ? 8 : 4).map(t => {
    const x = 0.879 - 0.046 * t + 0.005 * sin(t * Math.PI)
    const y = 0.189 + t * 0.213
    const z = 2.246 + 0.032 * t - 0.012 * sin(t * Math.PI)
    const k = 1 - 0.61 * smoothstep(t, 0.739, 1) - 0.197 * (1 - smoothstep(t, 0, 0.217))
    const at = (w, d) => {
      const dx = w * k
      return [s * (x + dx), y, z + d - 1.096 * dx - 4 * dx * dx]
    }
    return [
      at(-0.043, -0.086),
      at(-0.037, -0.003),
      at(-0.029, 0.002),
      at(-0.024, 0.003),
      at(-0.019, -0.004),
      at(-0.013, -0.007),
      at(-0.008, 0.003),
      at(0.004, 0.004),
      at(0.009, 0.001),
      at(0.013, -0.007),
      at(0.034, -0.009),
      at(0.039, 0.004),
      at(0.043, 0.002),
      at(0.055, -0.071)
    ]
  })
  const band = (finish, start, end, color) =>
    m.patch(
      finish,
      rows.map(r => r.slice(start, end + 1)),
      color
    )
  band('weave', 0, 2)
  band('trim', 2, 3, steel)
  band('trim', 3, 5, black)
  band('trim', 5, 6, oxblood)
  band('trim', 6, 8, 0xd31a0e)
  band('trim', 8, 9, oxblood)
  band('trim', 9, 11, deep)
  band('weave', 11, 13)
  for (const end of [rows[0], rows.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], carbon)
  if (!detailed) return
  for (const row of rows.slice(1, -1)) {
    const lip = row.slice(9, 12)
    m.patch('trim', [lip, lip.map(([x, y, z]) => [x, y + 0.004, z + 0.005])], carbon)
  }
}

// The carbon frame joins the side outlet to the underfloor. A small
// optical break outlines the edge of the heat shield above each bank.
function bumperDuct(m, s, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  const arm = loft(
    [
      [0, 0.359, 2.324],
      [0.046, 0.359, 2.324],
      [0.093, 0.368, 2.324],
      [0.218, 0.368, 2.325],
      [0.316, 0.365, 2.324],
      [0.376, 0.408, 2.309],
      [0.439, 0.437, 2.301],
      [0.647, 0.446, 2.276],
      [0.755, 0.437, 2.258],
      [0.805, 0.387, 2.289],
      [0.831, 0.206, 2.255],
      [0.848, 0.173, 2.238]
    ],
    detailed ? 2 : 1
  ).map(([x, y, z]) => {
    const f = smoothstep(x, 0.754, 0.822)
    const at = (v, d) => p(x + v * f, y + (1 - f) * v, z + d)
    return [
      at(0.027, -0.096),
      at(0.017, 0),
      at(0.007, 0.006),
      at(0.001, 0.009),
      at(-0.009, 0.007),
      at(-0.014, -0.023),
      at(-0.024, -0.171)
    ]
  })
  m.patch(
    'weave',
    arm.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    arm.map(r => r.slice(2, 4)),
    steel
  )
  m.patch(
    'weave',
    arm.map(r => r.slice(3))
  )
  // A narrow cooling screen behind the strakes.
  if (detailed) {
    for (let i = 0; i < 3; i++) {
      const y = 0.26 + i * 0.027
      m.patch(
        'trim',
        [0, 0.3].map(x => [p(x, y, 2.257), p(x, y + 0.007, 2.271), p(x, y + 0.012, 2.262)]),
        carbon
      )
    }
    for (const x of [0.068, 0.162, 0.244]) {
      m.patch(
        'trim',
        [
          [p(x, 0.26, 2.26), p(x + 0.007, 0.26, 2.26)],
          [p(x, 0.336, 2.259), p(x + 0.007, 0.336, 2.259)]
        ],
        deep
      )
    }
  }
}

function quarterApron(m, s, detailed) {
  const sweep = loft(
    [
      [0.956, 1.847, 0.241],
      [0.945, 1.881, 0.266],
      [0.928, 1.965, 0.252],
      [0.898, 2.065, 0.259],
      [0.873, 2.128, 0.351],
      [0.857, 2.173, 0.379],
      [0.837, 2.195, 0.402],
      [0.812, 2.214, 0.419],
      [0.792, 2.217, 0.412]
    ],
    detailed ? 2 : 1
  )
  const shroud = sweep.map(([x, z, h], i) => {
    const t = smoothstep(i / (sweep.length - 1), 0, 0.966)
    const a = t * Math.PI * 0.5
    const at = (d, y) => [s * (x + cos(a) * d), y, z + sin(a) * d]
    return [
      at(-0.101, h - 0.031),
      at(0.021, h),
      at(0.037, h - 0.009),
      at(0.041, h - 0.023),
      at(0.051, 0.168 + 0.066 * t),
      at(0.045, 0.144 + 0.056 * t),
      at(0.019, 0.133 + 0.038 * t),
      at(-0.115, 0.138 + 0.021 * t),
      at(-0.149, h - 0.067),
      at(-0.101, h - 0.031)
    ]
  })
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(0, 3) : [r[0], r[2]]))
  )
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(3, 6) : [r[3], r[5]]))
  )
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(6) : [r[5], r[7]]))
  )
  m.patch(
    'trim',
    shroud.map(row => row.slice(2, 4)),
    steel
  )
  if (detailed)
    m.patch(
      'trim',
      shroud.map(row => row.slice(5, 7)),
      carbon
    )
  for (const row of [shroud[0], shroud.at(-1)]) m.patch('weave', [row, row.map(() => row[7])])
  if (detailed) {
    // Vortex fences on the lower return stay clear of the wheels.
    for (const high of [0, 1]) {
      const blade = range(8).map(t => {
        const z = 1.89 + t * 0.171
        const x = 1.011 + 0.004 * high - 0.052 * t - 0.015 * t * t
        const y = 0.236 + 0.086 * high + 0.044 * t
        const r = 0.043 * (1 - 0.53 * t * t)
        const p = (u, h) => [s * (x + r * u), y + h, z + 0.005 * u]
        return [
          p(-2.38, 0.012),
          p(-0.09, 0.016),
          p(0.29, 0.012),
          p(0.36, 0.003),
          p(0.01, -0.005),
          p(-2.38, -0.009)
        ]
      })
      m.patch(
        'weave',
        blade.map(r => r.slice(0, 3))
      )
      m.patch(
        'trim',
        blade.map(r => r.slice(2, 4)),
        steel
      )
      m.patch(
        'weave',
        blade.map(r => r.slice(3))
      )
      for (const edge of [blade[0], blade.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[2])], steel)
    }
    for (const t of [0.429, 0.598]) {
      m.patch(
        'trim',
        shroud
          .slice(3, -2)
          .map(r =>
            [t, t + 0.037].map(u => [
              mix(r[3][0], r[4][0], u) + s * 0.002,
              mix(r[3][1], r[4][1], u),
              mix(r[3][2], r[4][2], u) + 0.003
            ])
          ),
        deep
      )
    }
  }
}

export function apron(m, detailed) {
  for (const s of [-1, 1]) {
    tray(m, s, detailed)
    bumperDuct(m, s, detailed)
    quarterApron(m, s, detailed)
    reflector(m, s, detailed)
    shield(m, s, detailed)
    for (const x of outlet.banks) exhaust(m, s, x, detailed)
  }
}
