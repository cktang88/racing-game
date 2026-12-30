import { MID, randomSource } from './lido-batch.js'
import { LIDO_SUN } from './daylight.js'

const { sin, cos, PI, abs } = Math
const oak = 0xac7043,
  heartwood = 0x643420,
  madder = 0x963323,
  lead = 0x342527

// Behind the crossing as seen down the two right-hand approaches.
export const bench = 13.4

export const cobalt = 0x164ea6,
  gold = 0xffc335,
  crimson = 0xc31d2e,
  ivory = 0xffefcd

// Project the narrow rails onto the level dirt. The course-wide shadow
// bake has a cell width near a metre, too coarse to see an oak plank.
function tiltShade(b, f, yaw) {
  const [sx, sy, sz] = LIDO_SUN
  const dx = (sz * sin(yaw) - sx * cos(yaw)) / sy
  const dz = -(sz * cos(yaw) + sx * sin(yaw)) / sy
  const end = 33.75
  function cast(x, z, w, h, r) {
    const strip = []
    for (const t of [-1, -0.6, 0.6, 1]) {
      const u = 0.994 - (Math.abs(t) === 1 ? 0 : 0.113)
      strip.push([
        [...f(x + r * t, 0.002, z), u, 0.25],
        [...f(x + w + r * t, 0.002, Math.min(z + h, 34.97)), u, 0.25]
      ])
    }
    b.sheet(strip, 0xffffff, 'shade')
  }
  for (const [height, width] of [
    [0.86, 0.398],
    [0.485, 0.137]
  ]) {
    cast(dx * height, -end + dz * height, 0, 2 * end, width)
  }
  for (let j = -9; j < 9; j++) {
    const z = j * 3.75
    cast(0, z, dx, dz, 0.147)
    cast(4.23, z, dx * 0.53, dz * 0.53, 0.074)
    cast(-4.38, z, dx * 1.15, dz * 1.15, 0.142)
  }
}

// A heater shield stitched over the rail with a raised, piped edge.
// Coordinates run down and across the face, so the arms fit either size.
export function blazon(b, f, x, y, z, w, blue) {
  const silk = blue ? 0x243d74 : 0x822e38
  const braid = blue ? 0xc99a43 : 0xdbc7a3
  const point = (u, v, layer) => f(x + w * (0.11 * (1 - u * u) + layer), y - v * w, z + u * w)
  function layer(d, color, ...pairs) {
    b.face(
      pairs.map(([u, v]) => point(u, v, d)),
      color,
      'trim',
      null,
      0.82,
      1
    )
  }
  for (const s of [-1, 1]) {
    for (const [size, fill, d] of [
      [1, braid, 0],
      [0.94, silk, 0.025]
    ]) {
      const u = size * s
      layer(
        d,
        fill,
        [0, 0.6 - size * 0.6],
        [0.5 * u, 0.6 - size * 0.6],
        [0.47 * u, 0.68],
        [0.32 * u, 0.6 + size * 0.36],
        [0, 0.6 + size * 0.59]
      )
    }
    if (blue) {
      for (const v of [0.2, 0.54])
        layer(0.054, braid, [0, v], [0.46 * s, v + 0.22], [0.44 * s, v + 0.37], [0, v + 0.16])
    } else {
      layer(0.054, braid, [0.09 * s, 0.39], [0.47 * s, 0.39], [0.46 * s, 0.56], [0.09 * s, 0.56])
    }
  }
  if (!blue) layer(0.061, braid, [-0.09, 0.05], [0.09, 0.05], [0.09, 1.09], [-0.09, 1.09])
}

// The rough wood scan's grain runs along V. Cut long floorboards and
// horizontal rails against their own axis, and vary the start of each cut.
export function joinery(b, f, yaw) {
  return (x, y, z, width, height, depth, color, detail = 0) => {
    if (!b.materials.listTimber || detail || color === gold) {
      return b.box(f(x, y, z), width, height, depth, color, -yaw, 'trim', detail, 0.61)
    }
    if (height >= width && height >= depth) {
      return b.box(f(x, y, z), width, height, depth, color, -yaw, 'listTimber', detail, 0.57)
    }
    const across = width > depth
    const length = across ? width : depth
    const span = across ? depth : width
    const point = (s, h, t) =>
      f(x + ((across ? t : s) * width) / 2, y + (h * height) / 2, z + ((across ? -s : t) * depth) / 2)
    const ring = t => [point(-1, -1, t), point(1, -1, t), point(1, 1, t), point(-1, 1, t)]
    const a = ring(-1),
      d = ring(1)
    let u = x * 0.39 + y + z * 0.61
    const v = z * 0.29 + x * 0.16
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4
      const end = u + (i % 2 ? height : span) / 1.62
      const light = i === 0 ? 0.46 : i === 2 ? 1 : 0.81
      b.face([a[i], a[next], d[next], d[i]], color, 'listTimber', [u, v, end, v + length / 2.4], light, light)
      u = end
    }
    b.face(a.reverse(), color, 'listTimber', null, 0.6, 0.81)
    b.face(d, color, 'listTimber', null, 0.6, 0.81)
  }
}

export function* rails(b, f, yaw, software) {
  const r = randomSource(38452)
  tiltShade(b, f, yaw)
  const plank = joinery(b, f, yaw)
  const peg = (p, q, radius, paint) => b.beam(p, q, radius, radius, paint, 5, 'trim', MID)
  // The trestles end below the pale lance rail. Tusks, not long low
  // struts, leave space for hooves on either side of the boards.
  const bay = 3.75
  for (let i = -9; i <= 9; i++) {
    if (i % 5 === 0) yield
    const z = bay * i
    plank(0, 0.49, z, 0.155, 1, 0.15, madder)
    plank(0, 0.076, z, 0.59, 0.16, 0.22, heartwood)
    plank(0, 0.33, z, 0.17, 0.075, 0.166, gold, MID)
    for (const side of [-1, 1]) {
      b.beam(f(side * 0.25, 0.1, z), f(side * 0.04, 0.67, z), 0.06, 0.055, madder, 4)
      if (!software) peg(f(side * 0.074, 0.78, z), f(side * 0.132, 0.78, z), 0.032, lead)
    }
    // Far timber palisade. Narrow gaps show the field through the rails.
    plank(-4.38, 0.59, z, 0.18, 1.21, 0.17, heartwood)
    plank(-4.38, 1.18, z, 0.21, 0.075, 0.21, oak)
    if (i % 2 === 0) blazon(b, f, -4.21, 1.11, z, 0.78, i < 0)
    // The driver's side is a loose rope boundary like the Arundel lists.
    const pin = f(4.23, 0.48, z)
    b.beam(f(4.24, -0.04, z), f(4.23, 0.53, z), 0.054, 0.041, oak, 5, 'trim', MID)
    if (i === 9) continue
    let last = pin
    const sag = 0.12 + 0.08 * r()
    for (let j = 1; j <= 5; j++) {
      const t = j / 5
      const next = f(4.23, 0.48 - 4 * sag * t * (1 - t), z + t * bay)
      peg(last, next, 0.015, ivory)
      last = next
    }
    const mid = z + bay / 2
    plank(0, 0.91, mid, 0.19, 0.14, bay - 0.009, i % 2 ? 0xf3dfaf : 0xffebc0)
    plank(0, 0.776, mid, 0.096, 0.135, bay - 0.14, madder)
    plank(0.047, 0.818, mid, 0.016, 0.024, bay - 0.15, gold, MID)
    plank(0, 0.485, mid, 0.075, 0.086, bay - 0.143, heartwood)
    for (const [k, color] of [0x9a603b, 0xa5673c, 0xc1824a].entries()) {
      plank(-4.26, 0.28 + k * 0.352, mid, 0.09, 0.218, bay - 0.008, color)
    }
    b.beam(f(-4.31, 0.18, z), f(-4.31, 1.1, z + bay), 0.077, 0.077, heartwood, 4, 'trim', MID)
    if (software) continue
    // Axial grain, patchy old red paint and the marks left by lances.
    for (let j = 0; j < 10; j++) {
      const base = 0.85 + 0.12 * r()
      const v = z + 0.1 + r() * (bay - 0.66)
      b.face(
        [f(0.097, base, v), f(0.097, base + 0.015 * r(), v + 0.065), f(0.097, base, v + r() * 0.56)],
        j % 2 ? madder : oak,
        'trim',
        null,
        1,
        1,
        MID
      )
    }
  }
}

// Two staggered pairs of U-shaped imprints per gallop stride. A low
// crescent catches the sun along the forward edge of the heel impression.
export function* hoofMarks(b, f, software) {
  const r = randomSource(6018869)
  const strokes = software ? 1 : 3
  for (const lane of [-1, 1]) {
    for (let k = 0; k < strokes; k++) {
      for (let step = -8; step < 8; step++) {
        if (step % 4 === 0) yield
        const v = (step + 0.52 * r()) * 4.16
        const u = 1.1 + sin(v * 0.65 + k * 2) * 0.25
        for (let toe = 0; toe < 4; toe++) {
          if (r() < 0.28) continue
          const x = lane * (u + (toe % 2 ? -0.15 : 0.13) + 0.08 * r())
          const z = v + 0.43 * toe + r() * 0.12
          if (abs(z) >= 34.95) continue
          const print = [[], []]
          const angle = (r() - 0.5) * 0.71
          const size = 0.062 + 0.037 * r()
          for (let j = 0; j <= 7; j++) {
            const a = angle + 4.9 * (j / 7 - 0.5)
            for (let edge = 0; edge < 2; edge++) {
              const rad = size * (edge ? 1 : 0.54)
              print[edge].push([
                ...f(x + rad * sin(a), 0.006, z - lane * 1.26 * rad * cos(a)),
                0,
                0,
                edge ? 0.91 : 0.56,
                edge && j < 3 ? 0xd79c6e : 0x734322
              ])
            }
          }
          b.sheet(print, 0x794826, 'trim', MID)
        }
      }
    }
  }
}
