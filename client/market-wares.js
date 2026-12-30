import { MID, frame, randomSource, tau } from './lido-batch.js'

const { sin, cos } = Math
const table = 0.904
const linen = [0x832b35, 0xe2aa53, 0x435b84, 0xa54f31, 0x678974, 0xe3cbaa]

// Rows of height, radius and light. A second ring turns the lip back
// into the vessel, so the mouth stays dark when seen from the high road.
const jug = [
  [0, 0.59, 0.24],
  [0.43, 1, 0.71],
  [0.64, 0.88, 1.04],
  [0.85, 0.34, 0.8],
  [1, 0.42, 1.14],
  [0.99, 0.29, 0.6],
  [0.84, 0.01, 0.08]
]
const basket = [
  [0, 0.69, 0.19],
  [0.74, 1, 0.82],
  [0.8, 0.99, 0.46],
  [1, 1.05, 1.16],
  [0.87, 0.85, 0.46],
  [0.9, 0.01, 0.22]
]
const apple = [
  [0, 0.51, 0.31],
  [0.47, 1, 0.73],
  [0.86, 0.77, 1.15],
  [0.96, 0.08, 0.92]
]
const rind = [
  [0, 0.91, 0.33],
  [0.35, 1, 0.69],
  [0.92, 0.97, 0.94],
  [1, 0.86, 1.12],
  [1, 0.009, 0.99]
]

function turn(b, f, x, y, z, r, h, ware, paint, n, cut = 0) {
  const rings = ware.map(([v, width, light]) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const angle = (cut || Math.PI) + ((tau - 2 * cut) * i) / n
      const reach = r * width
      return [...f(x + reach * sin(angle), y + v * h, z + reach * cos(angle)), i / n, v, light]
    })
  )
  b.sheet(rings, paint, 'trim', MID)
  if (cut) {
    const low = f(x, y, z),
      high = f(x, y + h, z)
    for (const i of [0, n])
      b.face([low, ...rings.slice(0, -1).map(row => row[i]), high], 0xffe0a2, 'trim', null, 0.62, 1, MID)
  }
}

// Squat willow baskets, fruit above the rim and a few leaves mixed in,
// as in Moillon's At the Market Stall and the Vaucluse produce markets.
function produce(b, f, x, z, r, rng, small, gold, cart = false) {
  const h = r * 0.81
  turn(b, f, x, table, z, r, h, basket, 0xd0934c, small ? 7 : 10)
  const fruit = gold ? [0xc49335, 0xfcb654, 0x9eaa4a] : [0xa82b1b, 0xbc4b23, 0xdd7829]
  const count = small ? 5 : cart ? 7 : 6
  const top = !small && cart ? 3 : 2
  const y = table + h * 0.81
  for (let i = 0; i < count + top; i++) {
    const a = i < count ? (tau * i) / count : (tau * i) / top + 0.32
    const d = (i < count ? 0.62 : 0.3) * r
    const radius = r * ((cart ? 0.241 : 0.28) + rng() * 0.059)
    const level = y + (i < count ? 0 : r * 0.38)
    const u = x + d * cos(a),
      v = z + d * sin(a)
    turn(
      b,
      f,
      u,
      level,
      v,
      radius,
      radius * 1.74,
      apple,
      fruit[i % 3],
      cart ? (small ? 5 : 7) : small ? 4 : 5
    )
    if (i % 3 === 0) {
      const leaf = level + radius * 1.55
      b.face(
        [
          f(u, leaf, v),
          f(u + 0.04, leaf + 0.05, v - 0.041),
          f(u + 0.129, leaf + 0.09, v + 0.03),
          f(u + 0.064, leaf + 0.061, v + 0.05)
        ],
        0x87a245,
        'trim',
        null,
        0.47,
        1,
        MID
      )
    }
  }
  if (small || gold) return
  const handle = []
  const segments = cart ? 14 : 8
  for (let i = 0; i <= segments; i++) {
    const a = (Math.PI * i) / segments
    handle.push(
      [-0.014, 0.014].map(t => [
        ...f(x + (r + t) * cos(a), table + h + (1.45 * r + t) * sin(a), z + 0.06 * cos(a)),
        i,
        t
      ])
    )
  }
  b.sheet(handle, 0xc79558, 'trim', MID)
}

// The fold turns underneath at the street edge of each bolt. Keep the
// pale woven bands on the ends even where the stack sits askew.
function cloth(b, f, x, y, z, w, h, tone, skew) {
  const fold = [
    [-0.21, 0.9, 0.73],
    [0.19, 1, 1],
    [0.222, 0.62, 0.91],
    [0.203, 0, 0.35]
  ]
  const panels = [-1, -0.81, -0.73, 1].map(t =>
    fold.map(([d, lift, light]) => [
      ...f(x + t * w - skew * d, y + h * lift, z + d + skew * t * w),
      t,
      d,
      light
    ])
  )
  for (let i = 0; i < 3; i++) b.sheet(panels.slice(i, i + 2), i === 1 ? 0xf8d68a : tone, 'trim', MID)
  for (const i of [0, 3])
    b.face(
      [...panels[i], f(x + (i ? w : -w) + skew * 0.21, y, z - 0.21 + skew * (i ? w : -w))],
      tone,
      'trim',
      null,
      0.86,
      0.35,
      MID
    )
}

export function marketWares(b, site, small) {
  const world = frame(site.origin, site.yaw)
  const f = (x, y, z) => world(x * site.side, y, z)
  const rng = randomSource(5273 + Math.round(site.station * 87))
  const goods = site.role % 4
  const steps = small ? 6 : 8
  const jar = (x, z, h, dye) => {
    turn(b, f, x, table, z, h * 0.381, h, jug, dye, steps)
    if (h < 0.42) return
    // Clay strap from the neck to the widest point of the pitcher.
    const bow = [
      [0.12, 0.85],
      [0.36, 0.92],
      [0.5, 0.8],
      [0.5, 0.59],
      [0.35, 0.45]
    ]
    const loop = bow.map(([u, v], i) =>
      [-1, 1].map(sign => {
        const a = (i * Math.PI) / 4
        return [
          ...f(x + h * (u + 0.058 * sign * sin(a)), table + h * (v + 0.058 * sign * cos(a)), z),
          i,
          sign,
          0.82 + 0.19 * sign
        ]
      })
    )
    b.sheet(loop, dye, 'trim', MID)
  }
  if (goods === 0) {
    for (const x of [-0.88, 0.85]) {
      const count = (x < 0 ? 2 : 4) + Math.floor(2 * rng())
      const start = Math.floor(6 * rng())
      for (let j = 0; j < count; j++)
        cloth(
          b,
          f,
          x + rng() * 0.12 - 0.05,
          table + j * 0.077,
          0.33,
          0.32 + rng() * 0.079,
          0.082,
          linen[(start + j) % 6],
          0.34 * rng() - 0.17
        )
    }
    // The seller has opened the top bolt on the clear part of the table.
    cloth(b, f, 0, 0.914, 0.288, 0.39, site.role ? 0.011 : 0.029, 0xb16646, 0.083)
  } else if (goods === 1) {
    const wheel = (x, y, z, r, cut) => turn(b, f, x, y, z, r, 0.135, rind, 0xe3a648, steps, cut)
    wheel(-0.91, table, 0.326, 0.299)
    wheel(-0.91, 1.039, 0.326, 0.253, 0.77)
    wheel(-0.31, table, 0.38, 0.217)
    jar(1.048, 0.276, 0.53, 0x9b442b)
    jar(0.653, 0.44, 0.364, 0x729681)
  } else if (goods === 2) {
    jar(-1.084, 0.265, 0.44 + 0.13 * rng(), 0x8aa685)
    jar(-0.681, 0.417, 0.27 + 0.16 * rng(), 0xe0aa5b)
    jar(-0.332, 0.213, 0.25 + 0.11 * rng(), 0xc97448)
    jar(1.031, 0.334, 0.49 + 0.13 * rng(), 0xa34d2f)
    turn(b, f, 0.519, table, 0.385, 0.244, 0.16, basket, 0x618b8d, steps)
  } else {
    produce(b, f, 0.738, 0.35, 0.292, rng, small, false)
    produce(b, f, -0.713, 0.36, 0.238, rng, small, true)
    if (site.role === 7) cloth(b, f, -0.086, 0.913, 0.302, 0.294, 0.026, 0xd69a48, -0.07)
  }
}

// The open barrows leave the projecting shafts and the axle clear.
export function barrowLoad(b, f, small, orchard) {
  const rng = randomSource(orchard ? 76283 : 2715)
  produce(b, f, -0.68, -0.025, 0.283, rng, small, !orchard, true)
  if (orchard) {
    produce(b, f, 0.58, 0.01, 0.314, rng, small, true, true)
    turn(b, f, -0.1, table, 0.11, 0.181, 0.41, jug, 0x8e5131, 7)
  } else {
    cloth(b, f, 0.057, 0.91, -0.23, 0.36, 0.018, 0xb97748, 0.039)
    for (let j = 0; j < 3; j++)
      cloth(b, f, 0.037 * j, table + 0.081 * j, 0.149, 0.333, 0.086, linen[4 - j], 0.085 * j)
    turn(b, f, 0.758, table, 0.065, 0.218, 0.58, jug, 0x508073, 8)
  }
}

// The deep arched bays at Monpazier have room for a pair of shelves
// behind the sill. Some owners prop up the top shutter in the recess,
// others use the depth for folded stock and a second row of crocks.
export function shopWindow(b, wall, yaw, x, y, z, r, depth) {
  const [px, , pz] = wall(x, y, z)
  const rng = randomSource(1 + Math.abs(Math.floor(px * 617 + pz * 1949)))
  const side = rng() < 0.5 ? 1 : -1
  const f = (u, v, d) => wall(x + side * u, y + v, z + d)
  const h = 0.929 + rng() * 0.206
  const front = -0.22 + rng() * 0.254
  const oak = 0xb88150
  const stain = rng() < 0.52 ? 0x82472f : 0x716245
  b.box(f(0, (h - 0.1) / 2, front - 0.271), 2 * r, h - 0.1, 0.48, stain, yaw, 'bark')
  b.box(f(0, h - 0.056, front - 0.122), 2 * r + 0.091, 0.112, 0.711, oak, yaw)
  for (const side of [-1, 1]) {
    const u = side * (r - 0.118)
    b.beam(f(u, h - 0.47, front - 0.028), f(u, h - 0.116, front + 0.178), 0.058, 0.048, oak, 4, 'trim', MID)
  }

  const clothier = rng() > 0.57
  const deep = rng() < 0.55
  const pile = (u, v, d, count) => {
    const colour = Math.floor(rng() * 6)
    for (let j = 0; j < count; j++)
      cloth(
        b,
        f,
        u + 0.08 * rng(),
        v + j * 0.092,
        d,
        0.353 + 0.042 * rng(),
        0.098,
        linen[(colour + j) % 6],
        0.18 * rng() - 0.09
      )
  }
  const shelf = 1.61 + 0.23 * rng()
  const d = front - 0.124
  if (deep) {
    b.box(f(0, shelf - 0.044, 0.293 - depth), 2 * r, 0.088, 0.576, oak, yaw, 'trim', MID)
    if (clothier) pile(0.19 * r, shelf, 0.29 - depth, 2)
    else turn(b, f, 0.42 * r, shelf, 0.26 - depth, 0.174, 0.395, jug, 0x9f6239, 5)
  } else {
    const near = 2.04 + 0.34 * rng()
    const lid = u => [f(u, 2.772, -0.83), f(u, near, front + 0.209)]
    b.face([...lid(-r), ...lid(r).reverse()], stain, 'trim', null, 0.49, 0.61, MID)
    b.box(f(0, near, front + 0.209), 2 * r, 0.092, 0.105, oak, yaw, 'trim', MID)
    for (const sign of [-1, 1]) {
      const a = sign * (r - 0.084)
      b.beam(f(a, 1.49, -0.315), f(a, near, front + 0.194), 0.052, 0.041, oak, 4, 'trim', MID)
    }
  }
  if (clothier) {
    pile(-0.492 * r, h, d, 3)
    pile(0.353 * r, h, d + 0.025, deep ? 1 : 2)
  } else {
    turn(b, f, -0.54 * r, h, d, 0.216, 0.45 + 0.193 * rng(), jug, rng() < 0.5 ? 0xcb7851 : 0x6d9584, 6)
    if (deep) turn(b, f, 0.301 * r, h, d + 0.061, 0.248, 0.179, basket, 0xddaa62, 6)
    else {
      turn(b, f, -0.11 * r, h, d + 0.058, 0.153, 0.36, jug, 0xd09554, 5)
      turn(b, f, 0.591 * r, h, d - 0.042, 0.206, 0.536, jug, 0x984426, 6)
    }
  }
}
