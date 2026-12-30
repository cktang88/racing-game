import { harbourWater } from './lido-wake.js'
import { sloopSteps } from './lido-sloops.js'
import { at, frame, mix, tau, MID } from './lido-batch.js'

const { PI, cos, sin, max } = Math
const hull = 0xfffdf5,
  white = 0xf4f6f4,
  mist = 0xb9cad3
const glass = 0x365f77,
  slate = 0x192b39,
  steel = 0xa2b4c4
const teak = 0xcb9861,
  brass = 0xe9b258
const pearl = 'pearl',
  windowpane = 'glass'

// All decks share the same station and scale. The hull flares above
// the waterline, turns up at the bow and tapers to an open beach deck.
function yacht(b, p, yaw, scale, base, accent, decks) {
  const F = frame(p, yaw)
  const q = (x, y, z = 0) => F(x * scale, y * scale, z * scale)
  const plate = (x, y, z, w, h, d, c, detail = 0, mat = detail ? 'trim' : pearl) =>
    b.box(q(x, y, z), w * scale, h * scale, d * scale, c, yaw, mat, detail)
  const cable = (p, q, r, color, detail = 0) => b.beam(p, q, r * scale, r * scale, color, 5, 'trim', detail)
  // Longitudinal stations as [x, beam/2, deck height, rake].
  const ketch = decks === 1
  const profile = [
    [-50, 6.04, 1.42, 0.69],
    [-49.7, 6.82, 1.58, 0.44],
    [-48.3, 7.52, 2.11, 0.15],
    [-42, 8.06, 5.8, 0],
    [-38, 8.24, 6.06, 0],
    [-29, 8.65, 6.08, 0],
    [-16, 8.81, 6.12, 0],
    [-5, 8.88, 6.19, 0],
    [7, 8.76, 6.28, 0],
    [15, 8.59, 6.49, 0],
    [23, 8.33, 6.87, 0.42],
    [32, 7.53, 7.31, 1.03],
    [39, 6.32, 7.85, 1.52],
    [45, 4.67, 8.46, 2.08],
    [49.91, 2.68, 8.93, 2.56],
    [52.93, 0.88, 9.29, 3.05],
    [54.03, 0.034, 9.53, 3.22]
  ]
  // Return the same interpolated surface used by the hull strip so
  // portlights, rub rails and tender garage panels sit against the plate.
  function section(x) {
    let i = 1
    while (i < profile.length - 1 && x > profile[i][0]) i++
    const a = profile[i - 1],
      c = profile[i],
      t = (x - a[0]) / (c[0] - a[0])
    return a.map((u, j) => mix(u, c[j], t))
  }
  for (const sign of [-1, 1]) {
    const body = (r, y, w = 0, k = 1) => {
      const [x, radius, h, rake] = r
      const t = y / h
      return q(x - rake * (1 - t), y, sign * max(0.004, radius * (0.947 + t * 0.053) + w) * k)
    }
    const hullRow = (offset, t, width, tint, level, rad = 1) =>
      profile.map(r => {
        const h = r[2] * t + offset
        return [...body(r, h, width, rad), r[0] * 0.23, h * 0.23, level, tint]
      })
    b.sheet(
      [
        hullRow(-0.23, 0, -0.67, slate, 0.41),
        hullRow(0.09, 0, -0.31, slate, 0.53),
        hullRow(0.4, 0, 0, slate, 0.81),
        hullRow(0.54, 0, 0, base, 0.72),
        hullRow(-0.28, 1, 0, base, 0.98),
        hullRow(-0.21, 1, 0.08, white, 1),
        hullRow(0, 1, 0.08, white, 1),
        hullRow(0, 1, -0.39, white, 1),
        hullRow(-0.08, 1, -0.44, teak, 0.71),
        hullRow(-0.08, 1, 0, teak, 0.96, 0)
      ],
      base,
      pearl
    )
    const line = (a, c, y, h, d, color, detail = 0, mat = 'trim') => {
      const rows = [section(a), ...profile.filter(r => r[0] > a && r[0] < c), section(c)]
      b.sheet(
        rows.map(r => [
          [...body(r, y, d), r[0] * 0.13, 0, 0.58],
          [...body(r, y + h, d), r[0] * 0.13, 1]
        ]),
        color,
        mat,
        detail
      )
    }
    line(-47.8, 51.8, 0.56, 0.097, 0.023, brass)
    line(-42.4, -15, 1.63, 0.17, 0.023, slate)
    line(-40.9, -14, 1.84, 0.092, 0.032, white)
    line(-36.2, -15.6, 2.43, 2.64, 0.032, slate, 0, windowpane)
    line(-35.8, -16.1, 2.56, 2.31, 0.051, glass, 0, windowpane)
    for (let i = 0; i < 8; i++) line(-34 + i * 2.49, -33.84 + i * 2.49, 2.55, 2.39, 0.093, white, MID)
    for (let i = 0; i < 21; i++) {
      const x = -11.9 + i * 2.72
      if (i % 6 === 2 || i === 19) continue
      const y = section(x)[2]
      // Trim first, inset dark glazing above the reflected blue sill.
      const w = i > 13 ? 0.73 : 0.59
      line(x - w - 0.068, x + w + 0.068, y - 2.51, 1.46, 0.038, mist)
      line(x - w, x + w, y - 2.44, 1.28, 0.066, slate, 0, windowpane)
      line(x - w, x + w, y - 2.44, 0.11, 0.085, steel, MID)
      line(x - 0.26, x + 0.26, 1.91, 0.43, 0.056, slate, MID)
    }
    // Higher foredeck gets its own sockets, fairleads and stanchions.
    const bows = []
    for (let i = 0; i <= 25; i++) {
      const x = mix(17, 53.1, i / 25)
      const r = section(x),
        h = r[2]
      const a = body(r, h, -0.24),
        c = body(r, h + 1.02, -0.24)
      if (i % 2 === 0) cable(a, c, 0.056, white, MID)
      bows.push([
        [...c, i * 0.1, 0, 0.52],
        [...body(r, h + 1.13, -0.24), i * 0.1, 1]
      ])
    }
    b.sheet(bows, steel, 'trim', MID)
    for (const x of [33, 35, 42.6, 44.6, 46.6]) {
      const h = section(x)[2]
      line(x - 0.55, x + 0.55, h - 0.96, 0.39, 0.062, slate)
    }
    // Sun pads and sculpted steps leading up from the bathing platform.
    for (let i = 0; i < 12; i++) {
      const x = -48.5 + i * 0.56
      const y = section(x + 0.31)[2]
      plate(x, y + 0.043, sign * 5.48, 0.57, 0.29, 2.46, white, MID)
      plate(x, y + 0.2, sign * 5.48, 0.61, 0.047, 2.48, teak, MID)
    }
    plate(-46.93, 2.88, sign * 1.41, 2.53, 0.72, 2.07, white, MID)
    plate(-46.34, 3.36, sign * 1.41, 0.74, 0.26, 2.07, accent, MID)
    cable(q(-49.43, 1.57, sign * 6.53), q(-49.43, 2.76, sign * 6.53), 0.072, white, MID)
    cable(q(-49.43, 2.76, sign * 6.53), q(-41.45, 7.21, sign * 6.53), 0.071, brass, MID)
    cable(q(-41.45, 7.21, sign * 6.53), q(-41.45, 5.67, sign * 6.53), 0.069, white, MID)
  }
  // Transom, aft transom door and boot stripe.
  b.face(
    [q(-50.7, -0.15, -5.4), q(-50.7, -0.15, 5.4), q(-50.01, 1.42, 6.04), q(-50.01, 1.42, -6.04)],
    base,
    pearl,
    null,
    0.41,
    1
  )
  plate(-43.62, 3.68, 0, 3.14, 4.12, 8.26, base)
  plate(-45.21, 3.74, 0, 0.044, 2.86, 7.81, glass, 0, windowpane)
  plate(-43.89, 5.78, 0, 3.86, 0.33, 8.61, white)
  // Work from the actual berth side. A low pontoon and two breast
  // lines keep the stern tied up even in an elevated photograph.
  const shore = decks === 4 ? 1 : -1
  const z = shore * 13.16
  plate(-13, 1.16, z, 52, 0.4, 2.34, white)
  plate(-13, 1.39, z, 52.1, 0.11, 2.43, teak)
  for (let i = 0; i < 5; i++) {
    const x = 12.4 - i * 12.68
    b.beam(q(x, -0.34, z), q(x, 2.15, z), 0.23, 0.23, slate, 7)
    b.beam(q(x, 2.14, z), q(x, 2.49, z), 0.25, 0.04, white, 7)
    cable(q(x, 2.02, z), q(x + (i % 2 ? 5.5 : -4.79), 5.48, shore * 8.37), 0.058, steel, MID)
  }
  // Streamlined rounded deck plates. At every corner the upper glass
  // retreats further than the deck edge and leaves a sheltered walk.
  function outline(a, c, r) {
    const path = []
    for (const end of [1, -1]) {
      const x = end > 0 ? c : a
      const rx = max(1, r + 0.31)
      for (let j = 0; j <= 10; j++) {
        const angle = j * PI * 0.1
        path.push([x + end * rx * sin(angle), r * end * cos(angle)])
      }
    }
    path.push(path[0])
    return path
  }
  function band(a, c, r, levels, paint, material = pearl, detail = 0) {
    const path = outline(a, c, r)
    const line = ([y, extend, shade, inset = 0]) =>
      path.map(([x, z], i) => {
        const dx = (x - (a + c) * 0.5) / ((c - a) * 0.5 + r)
        return [...q(x + dx * extend - inset, y, z * (1 + extend / r)), i / 6, y * 0.25, shade]
      })
    b.sheet(levels.map(line), paint, material, detail)
  }
  function lid(a, c, r, y, color) {
    const path = outline(a, c, r)
    const patio = path.slice(0, -1).map(([x, z]) => q(x, y, z))
    b.face(patio, color, pearl)
  }
  function lounge(x, y, z, colour) {
    plate(x, y + 0.28, z, 2.61, 0.55, 1.37, white, MID)
    plate(x + 0.11, y + 0.61, z, 2.56, 0.19, 1.24, colour, MID)
    plate(x + 0.89, y + 0.82, z, 0.79, 0.31, 1.22, white, MID)
    for (const d of [-1, 1]) plate(x + 0.45, y + 0.59, z + 0.64 * d, 1.76, 0.23, 0.12, teak, MID)
  }
  function folded(x, y, z, colour) {
    const staff = q(x, y, z)
    cable(staff, q(x, y + 2.77, z), 0.064, steel, MID)
    b.beam(q(x, y + 0.94, z), q(x, y + 1.18, z), 0.27, 0.38, colour, 9, 'trim', MID)
    b.beam(q(x, y + 1.18, z), q(x, y + 2.69, z), 0.38, 0.04, white, 9, 'trim', MID)
    b.beam(q(x, y + 1.66, z), q(x, y + 1.78, z), 0.29, 0.26, colour, 9, 'trim', MID)
    plate(x, y + 0.08, z, 0.62, 0.21, 0.64, steel, MID)
  }
  const level = 6.09
  for (let i = 0; i < decks; i++) {
    const a = (ketch ? -24.72 : -35.62) + i * 4.79
    const c = (ketch ? 14 : 21.18) - i * 4.55
    const r = (ketch ? 6.4 : 7.78) - i * 0.68
    const y = level + i * 3.15
    const deckColor = i === decks - 1 ? white : hull
    const roof = y + 3.15
    band(
      a,
      c,
      r,
      [
        [y, -0.06, 0.63],
        [y + 0.17, 0.1, 0.92],
        [y + 0.86, -0.11, 1],
        [y + 0.97, -0.17, 0.86]
      ],
      deckColor
    )
    band(
      a,
      c,
      r,
      [
        [y + 0.95, -0.18, 0.54],
        [y + 1.09, -0.23, 0.91]
      ],
      accent
    )
    const ca = a + 8.76,
      cc = c - 1.29
    band(
      ca,
      cc,
      r - 0.49,
      [
        [y + 0.34, 0.11, 0.32],
        [y + 2.71, -0.33, 0.86, 0.67]
      ],
      glass,
      windowpane
    )
    band(
      ca,
      cc,
      r - 0.49,
      [
        [y + 1.22, 0.02, 0.6, 0.14],
        [y + 1.31, 0.02, 1, 0.14]
      ],
      steel,
      'trim',
      MID
    )
    const nextA = a + i * 0.63
    band(
      nextA,
      c,
      r,
      [
        [roof - 0.52, -0.5, 0.31],
        [roof - 0.36, 0.13, 0.76],
        [roof - 0.17, 0.14, 1],
        [roof, 0.03, 0.72]
      ],
      deckColor
    )
    lid(nextA, c, r, roof, i === decks - 1 ? white : teak)
    lid(nextA, c, r - 0.4, roof - 0.5, mist)
    // Walk-around stern, polished rail and stanchions. The chairs sit
    // outside the covered cabin space, with paired folded umbrellas.
    function point(t, h) {
      const a = t * PI
      return q(nextA - (r + 0.23) * sin(a), roof + h, r * 0.973 * cos(a))
    }
    for (const h of [0.51, 1.04]) {
      const rails = Array.from({ length: 19 }, (_, k) => [
        [...point(k / 18, h), k / 18, 0, 0.52],
        [...point(k / 18, h + 0.085), k / 18, 1]
      ])
      b.sheet(rails, h === 0.51 ? steel : brass, 'trim', MID)
    }
    for (let k = 0; k <= 18; k += 2) cable(point(k / 18, 0), point(k / 18, 1.12), 0.054, white, MID)
    for (const d of [-1, 1]) {
      lounge(a - 2.69, roof, d * 1.32, accent)
      if (!(i % 2)) folded(a - 0.72, roof, d * 3.43, accent)
      const x = a - 5.14 + i * 0.73
      cable(q(x - 0.84, y, d * 3.77), q(x, roof - 0.23, d * 3.77), 0.141, white)
      cable(q(x - 0.39, y + 1.14, d * 3.77), q(a - 1.11, roof - 0.21, d * 6.32), 0.089, steel, MID)
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 11 - i; j++) {
        const x = mix(ca + 0.82, cc - 0.5, j / (10 - i))
        const d = sign * (r - 0.43)
        const rib = (rise, w) => q(x - 0.3 * rise, y + rise, d - sign * 0.18 * rise + w)
        b.face(
          [rib(0.78, 0), rib(0.78, 0.16 * sign), rib(2.78, 0.16 * sign), rib(2.78, 0)],
          slate,
          'trim',
          null,
          0.37,
          1,
          MID
        )
        cable(rib(0.81, 0.07 * sign), rib(2.71, 0.07 * sign), 0.096, slate, MID)
      }
      // The aft flying buttress is raked into the deck above.
      for (const x of [a - 0.73, a + 5, c - 6.74]) {
        const d = sign * (r - 0.11)
        const bevel = x === a + 5 ? 2.48 : 0.39
        const w = x === a + 5 ? 2.04 : 0.33
        const A = (t, k, z = 0) => q(x + k * w + bevel * t, y + 0.71 + 2.01 * t, d + z * sign)
        b.face([A(0, 0), A(0, 1), A(1, 1), A(1, 0)], white, pearl, null, 0.7, 1)
        b.face([A(0, 0, -0.39), A(0, 0), A(1, 0), A(1, 0, -0.39)], mist, pearl, null, 0.59, 0.83)
      }
    }
  }
  const top = level + decks * 3.15
  const bridge = 1.96 - decks * 1.82
  // Satellite domes, shaded radomes, and the swept radar mast.
  const radar = (x, z, y, r) => {
    const rings = [
      [-0.89, 0.45, 0.45],
      [-0.71, 0.71, 0.57],
      [-0.33, 0.95, 0.74],
      [0.08, 1, 0.93],
      [0.52, 0.87, 1],
      [0.88, 0.51, 1],
      [1, 0.07, 1]
    ]
    b.sheet(
      rings.map(([v, radius, l]) =>
        Array.from({ length: 13 }, (_, j) => {
          const a = (tau * j) / 12
          return [...q(x + radius * r * cos(a), y + v * r, z + radius * r * sin(a)), j / 12, v, l]
        })
      ),
      white,
      pearl
    )
    plate(x, y - r * 0.93, z, r, 0.27, r, mist)
  }
  if (ketch) {
    // Both booms ease to port with the crosswind. Cut the taper
    // and the seams into the cloth, including the narrow head panel.
    for (const [x, h, length] of [
      [-16, 33, 19],
      [12, 43, 24]
    ]) {
      const head = q(x - 2.19, h)
      const heel = q(x, top)
      b.beam(heel, head, 0.39 * scale, 0.13 * scale, white, 11, pearl)
      cable(q(x - 2.19, h - 0.93), q(x - 2.23, h + 0.83), 0.06, steel)
      const foot = top + 2.02
      const peak = foot + 1.4
      const sheetAngle = x < 0 ? -0.31 : -0.17
      const swing = d => d * sheetAngle
      cable(q(x, foot), q(x - length, peak, swing(length)), 0.28, slate)
      for (const sign of [-1, 1]) {
        const socket = q(x - 1, top, sign * 5.8)
        cable(socket, head, 0.034, white)
        for (const t of [0.4, 0.67]) {
          const p = q(x - 2.19 * t, top + (h - top) * t)
          cable(p, q(x - 2.19 * t, top + (h - top) * t, sign * 4.7), 0.094, steel)
        }
      }
      const row = (t, shade) =>
        Array.from({ length: 9 }, (_, j) => {
          const u = j / 8
          const chord = u * length * (1 - t)
          const y = mix(foot, h - 0.56, t) + u * (peak - foot) * (1 - t)
          const camber = sin(u ** 0.81 * PI)
          const point = q(x - 2.19 * t - 0.24 - chord, y, swing(chord) - 1.94 * camber * (1 - t))
          return [...point, u, t, shade * (0.7 + 0.3 * camber)]
        })
      const stations = [0, 0.19, 0.27, 0.32, 0.53, 0.57, 0.81, 0.99]
      const tone =
        x < 0
          ? [0xfff2d8, 0x2a9fa6, 0x205d80, 0x39a6a1, 0xffe1ab, 0xfff2d8, 0x205d80]
          : [0xfff2d8, accent, 0x205d80, 0xfff2d8, 0x23bec5, 0xfff2d8, 0xfff2d8]
      for (let i = 1; i < stations.length; i++) {
        const t = stations[i]
        b.sheet([row(stations[i - 1], 0.87), row(t - 0.004, 1), row(t, 0.46)], tone[i - 1], 'enamel')
      }
      cable(head, q(x + 24, section(x + 24)[2]), 0.054, steel)
    }
    cable(q(9.81, 43), q(53, 9.54), 0.09, steel)
    cable(q(-18.19, 33), q(-48.91, 2.39), 0.052, white)
  } else {
    band(
      bridge - 4.5,
      bridge + 2.9,
      4.69,
      [
        [top - 0.07, 0, 0.49],
        [top + 1.1, -0.7, 0.89],
        [top + 1.21, -0.89, 1]
      ],
      white
    )
    lid(bridge - 4.5, bridge + 2.9, 3.9, top + 1.2, white)
    for (const sign of [-1, 1]) {
      radar(bridge - 6.35, sign * 2.62, top + 2.18, 1.33)
      radar(bridge + 3.91, sign * 2.61, top + 2.07, 1.04)
      cable(q(bridge - 2, top + 5.11), q(bridge - 3, top + 5.11, sign * 3.45), 0.16, white)
      cable(q(bridge - 3, top + 5.11, sign * 3.41), q(bridge - 3.27, top + 7.09, sign * 3.47), 0.045, steel)
    }
    b.beam(q(bridge, top + 0.68), q(bridge - 2, top + 5.65), 2.3 * scale, 1.06 * scale, white, 12, pearl)
    plate(bridge - 1.99, top + 5.44, 0, 3.7, 0.62, 3.92, white)
    radar(bridge - 2, 0, top + 7.1, 1.44)
    cable(q(bridge - 2, top + 8.12), q(bridge - 3, top + 12.26), 0.106, steel)
    plate(bridge - 2.46, top + 9.71, 0, 0.37, 0.28, 6.23, white)
    plate(bridge - 2.65, top + 10.67, 0, 0.29, 0.25, 3.39, steel)
  }
  const mast = q(-49.36, 7.83)
  cable(q(-46.03, 2.41), mast, 0.092, steel)
  const flag = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10,
      r = sin(t * 9) * 0.57
    return [
      [...q(-48.65 - 4.64 * t, 6.17 - 0.67 * t, r), t, 0, 0.53],
      [...q(-49.34 - 4.64 * t, 7.8 - 0.57 * t, r), t, 1, 1]
    ]
  })
  b.sheet(flag, accent)
  const edge = side => profile.map(([x, r, , rake]) => q(x - rake, 0, side * r * 0.9))
  const rail = edge(1).concat(edge(-1).reverse())
  rail.push(rail[0])
  return { x: p[0], z: p[2], scale, rail, heading: yaw }
}

export function* regatta(b, track, group) {
  const sky = group.children.find(m => m.material?.name === 'sky')?.material.uniforms
  const wind = sky?.wind.value.toArray() ?? [-0.94, 0.34]
  const boats = yield* sloopSteps(b, wind)
  yield
  boats.push(yacht(b, [-333, 0, -52], -0.445, 1.12, hull, 0xec5422, 4))
  yield
  boats.push(yacht(b, [-230, 0, -58], PI + 0.7, 0.868, 0x173859, 0xe25f23, 1))
  yield
  boats.push(yacht(b, [-183, 0, 13], -1.56, 0.84, 0xd3e7eb, 0x1a8896, 3))
  for (const s of [2183, 2194, 2205]) {
    const p = at(track, s, -9.6)
    b.beam(p, at(track, s, -9.6, 1.33), 0.219, 0.112, slate, 9)
    b.beam(at(track, s, -9.6, 1.29), at(track, s, -9.6, 1.39), 0.172, 0.197, white, 9)
    b.beam(at(track, s, -9.6, 1.37), at(track, s, -9.6, 1.48), 0.171, 0.093, brass, 9)
  }
  if (sky?.waves.value) return harbourWater(group, boats, wind, sky.waves.value)
}
