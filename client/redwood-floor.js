import { CUT_WIDTH, HALF_WIDTH } from '../shared/track.js'
import { frame, randomSource, tau } from './lido-batch.js'
import { SPIRE_SUN } from './daylight.js'

const { min, max, cos, sin, abs } = Math

// A buried saddle joins the bark to the soil on either side of each
// buttress. Follow the slope at each station, including the dying tips.
export function buttresses(b, soil, x, z, r, compact) {
  const spin = x - 0.1 * z
  const center = soil(x, z)
  const ends = compact ? [0, 0.24, 0.62, 1] : [0, 0.14, 0.29, 0.5, 0.73, 0.87, 1]
  const arch = compact ? [-1, 0, 1] : [-1, -0.74, -0.26, 0.12, 0.64, 1]
  for (let k = 0; k < 7; k++) {
    const a = spin + (k * tau) / 7 + 0.11 * cos(k * 4.7 + z)
    const local = frame([x, 0, z], a)
    const length = min(4.45, r * (2.64 + 0.62 * sin(a * 5 + z))) + 0.3
    const scale = r * (0.75 + 0.24 * sin(4 * a + spin))
    // Match the grain on the trunk where the ridge peels away from it.
    const grain = (0.25 - a / tau) * Math.round(2.5 * r) + x * 0.3
    const twist = sin(k * 7.3 + x)
    const sections = []
    let previous = center
    for (const t of ends) {
      const distance = 0.95 * r + (length - 0.95 * r) * t
      const curl = twist * (0.3 * sin(5.21 * t) + 0.51 * t)
      const [px, , pz] = local(distance, 0, curl)
      const ground = soil(px, pz)
      // Let the bank swallow an uphill root before it climbs a sheer wall.
      if (abs(ground - previous) > 1.9 || ground < center - 3 || ground > center + 1.46) break
      const height =
        max(0, center - ground) * max(0, 1 - 3.2 * t) +
        scale * (2.63 * (1 - t) ** 3.28 + 0.74 * (1 - t) ** 1.29 + 0.096 * sin(t * 16 + x)) -
        0.076
      const width = scale * (0.57 * (1 - t) ** 1.31 + 0.106)
      const row = arch.map(q => {
        const [u, , v] = local(distance, 0, curl + q * width)
        const bed = min(soil(u, v), ground + abs(q) * width)
        const rise = (1 - abs(q) ** 1.46) * height + 0.04 * scale * sin(q * 12 + t * 4)
        const y = bed + rise - 0.18 * q * q
        const shade = 0.11 + max(0, 1 - abs(q) ** 1.3) * (0.58 + 0.18 * q)
        const moss = sin(5.6 * a + 6.7 * t + 2.1 * q) > 0.14 && rise < 0.68
        return [
          u,
          y,
          v,
          grain - q * width * 0.37,
          (3 + y - center - (distance - r)) / 4.3 + sin(z),
          shade,
          moss ? 0x91ae63 : 0xded5c9
        ]
      })
      sections.push(row)
      previous = ground
    }
    if (sections.length < 2) continue
    // Even under a fallen bank the last cross-section meets the soil.
    for (const p of sections.at(-1)) p[1] = min(p[1], soil(p[0], p[2]) - 0.08)
    b.sheet(sections, 0xded5c9, 'bark', 127)
    const heel = sections[Math.floor(sections.length * 0.56)][compact ? 1 : 2]
    soil.shade(heel[0], heel[2], 0.59 + 0.46 * scale, 0.36)
    if (!compact && sections.length >= 5 && abs(twist) > 0.32) {
      const p = sections[3][2]
      const q = local(length * 0.8, 0, twist * 1.36)
      const t = local(length * 1.17, 0, twist * 1.46)
      q[1] = soil(q[0], q[2]) + 0.047
      t[1] = soil(t[0], t[2]) - 0.18
      if (abs(t[1] - q[1]) < 0.63 && abs(q[1] - p[1]) < 0.9) {
        b.beam(p, q, scale * 0.136, 0.1, 0x7f8265, 5, 'bark', 127)
        b.beam(q, t, 0.104, 0.031, 0xac9a75, 5, 'bark', 127)
      }
    }
  }
}

// Fronds follow the profiles in Poly Haven's Fern 02. Each starts at a
// common rhizome with separate elevation, azimuth, arch and sag.
const fronds = [
  [0.15, 0.052, 0.89, 0.077],
  [0.39, 0.237, 0.976, 0.086],
  [0.585, 0.501, 0.975, 0.077],
  [0.571, 0.035, 0.489, 0.067],
  [0.79, 0.105, 0.891, 0.063]
]

function swordFern(b, soil, x, z, r, random, compact, crowns) {
  const bed = soil(x, z)
  const angle = random() * tau
  const n = (compact ? 4 : 7) + Math.floor(random() * 4)
  const shade = random()
  const tint = shade < 0.16 ? 0x99dbb4 : shade < 0.63 ? 0xaadd99 : 0xd2f39a
  const droop = 0.09 + 0.15 * random()
  let left,
    right,
    top,
    low = Infinity,
    high = -Infinity
  for (let i = 0; i < n; i++) {
    const turn = angle + 2.39996 * i + 0.26 * random()
    const f = frame([x, bed - 0.075, z], turn)
    const length = r * (0.74 + 0.61 * random())
    const reach = length * (0.32 + (0.65 * i) / n)
    const up = length * (0.69 + 0.32 * random())
    const end = length * (0.91 - ((0.65 + droop) * i) / n)
    const [u, v, w, half] = fronds[Math.floor(random() * fronds.length)]
    const width = length * half * (1.6 + 0.51 * random())
    const twist = random() - 0.5
    // The lower, older fronds bow onto the duff and weather to bronze.
    // Keep the pinnae of the new, upright shoots visible from the road.
    const faded = i > n * 0.65 && random() < 0.39
    const colour = faded ? (shade < 0.35 ? 0xc78855 : 0xe6b969) : tint
    const curve =
      compact || length < 0.83
        ? [0, 0.52, 1]
        : length > 1.22 && i >= n * 0.26
          ? [0, 0.29, 0.52, 0.76, 1]
          : [0, 0.37, 0.72, 1]
    const rows = curve.map(t => {
      const bend = 0.29 * twist * t * t * length
      const y = up * 2 * t * (1 - t) + end * t * t
      const roll = 0.22 + twist * t * 1.95
      return [-1, 1].map(side => {
        const d = width * side
        return [
          ...f(reach * t, y + d * sin(roll), bend + d * cos(roll)),
          u + half * side,
          v + t * (w - v),
          0.055 + (0.54 - (0.12 * i) / n) * Math.sqrt(t) * (1 + 0.24 * side * twist)
        ]
      })
    })
    b.sheet(rows, colour, 'fern', 102)
    // The three extreme shoots enclose the dense heart of the rosette.
    // The outer tips are too fine to occlude a whole shadow texel.
    const [a, c] = rows.at(-2)
    const shoot = [(a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, (a[2] + c[2]) * 0.5]
    const across = SPIRE_SUN[0] * shoot[2] - SPIRE_SUN[2] * shoot[0]
    if (!top || shoot[1] > top[1]) top = shoot
    if (across < low) {
      low = across
      left = shoot
    }
    if (across > high) {
      high = across
      right = shoot
    }
  }
  if (r > 0.75) crowns.push([...left, ...top, ...right, x, bed, z])
}

// Damp hollows hold mixed colonies of sorrel and sedge. Bend each spray
// forward from independently buried stems, following the local contour
// even at the crown of a bank. The spare column of the fern scan is
// rotated: U runs down a plant and V runs across its leaves.
export function groundcover(b, soil, x, z, yaw, size, tile, rng, compact) {
  const f = frame([x, 0, z], yaw)
  const height = size * (0.33 + 0.25 * rng())
  const lean = (rng() < 0.5 ? -1 : 1) * size * (0.21 + 0.37 * rng())
  const spin = rng() * tau
  const columns = compact ? 2 : 4
  const rows = compact || size < 1.82 ? [[], []] : [[], [], []]
  const tint = tile === 3 ? 0xe3bf9b : rng() < 0.43 ? 0xbfeda9 : 0xe6efab
  for (let i = 0; i <= columns; i++) {
    const u = i / columns
    const offset = size * (u - 0.5)
    const curl = 0.16 * size * sin(3.7 * u + spin)
    const [px, , pz] = f(offset, 0, curl)
    const bed = soil(px, pz)
    const crown = sin(Math.PI * u) ** 0.63
    const [tx, , tz] = f(offset * (1 + 0.19 * crown), 0, curl + lean * crown)
    const land = crown < 0.01 ? bed : soil(tx, tz)
    for (let j = 0; j < rows.length; j++) {
      const t = j / (rows.length - 1)
      const rise = height * t * crown * (1.29 - 0.28 * t) * (1 + 0.31 * sin(5.7 * u + spin))
      const shift = t * t * crown
      rows[j].push([
        ...f(
          offset * (1 + 0.19 * shift),
          bed + (land - bed) * t * t - 0.084 * size - 0.035 + rise,
          curl + lean * shift
        ),
        (1000 - 104 * t) / 1024,
        (256 * (3 - tile) + 12 + 232 * u) / 1024,
        (0.055 + 0.48 * t * crown) * (1 + 0.33 * sin(9 * u - spin))
      ])
    }
  }
  b.sheet(rows, tint, 'fern', 102)
}

function* colonies(b, track, soil, compact) {
  const random = randomSource(81544)
  for (let s = 209; s < 850; s += 2.3 + 3.16 * random()) {
    for (const side of [-1, 1]) {
      if (random() < 0.14) continue
      const station = s + 3 * (random() - 0.5)
      const cut = track.branch(station)
      const route = cut?.side === side ? cut.route : 0
      const edge = route ? CUT_WIDTH : HALF_WIDTH
      const d = 1.36 + 3.22 * random() ** 1.42
      const p = track.sample(station, side * (edge + d), route)
      const patch = frame([p.x, 0, p.z], p.heading)
      const size = 1.03 + 1.21 * random()
      const count = 5 + Math.floor(5 * random())
      const seed = randomSource(73 + Math.floor(random() * 683719))
      const age = seed()
      soil.shade(p.x, p.z, 1.18 * size, 0.36)
      for (let i = 0; i < count; i++) {
        const a = seed() * tau
        const r = size * (1.45 - 0.55 * age) * Math.sqrt(seed())
        const lateral = max(1.06 - d, 0.81 * r * cos(a))
        const [x, , z] = patch(side * lateral, 0, 1.38 * r * sin(a))
        const width = min(1.26 * (d + lateral), size * (0.92 + 0.47 * seed()))
        const yaw = p.heading + tau * 0.25 + 1.86 * (seed() - 0.5)
        const tile = seed() < 0.33 ? 2 : age < 0.16 ? 3 : seed() < 0.57 ? 0 : 1
        if (compact && i % 3) continue
        groundcover(b, soil, x, z, yaw, width, tile, seed, compact)
      }
    }
    yield
  }
}

export function* understorey(b, track, soil, compact) {
  yield* colonies(b, track, soil, compact)
  const crowns = []
  const rng = randomSource(62143)
  // Open pockets of leaf litter alternate with dense colonies growing
  // out from the bases of trees. Leave sightlines at the branch noses.
  for (let s = 211; s < 855; s += 2.8 + 5.3 * rng()) {
    for (const side of [-1, 1]) {
      if (rng() < 0.14) continue
      const distance = 1.48 + 5.6 * rng() ** 1.7
      const size = 1.08 + 0.91 * rng()
      const count = 5 + Math.floor(rng() * 9)
      for (let i = 0; i < count; i++) {
        const station = s + 6 * (rng() - 0.5)
        const cut = track.branch(station)
        const route = cut?.side === side ? cut.route : 0
        const edge = route ? CUT_WIDTH : HALF_WIDTH
        const d = max(1.15, distance + 3.2 * (rng() - 0.5))
        const p = track.sample(station, side * (edge + d), route)
        const radius = min(0.77 * d, size * (0.57 + 0.63 * rng()))
        const seed = randomSource(73 + Math.floor(rng() * 149819))
        if (compact && i % 2) continue
        swordFern(b, soil, p.x, p.z, radius, seed, compact, crowns)
      }
    }
    yield
  }
  // Broken boughs lie across the fall line. Embed their ends so the
  // bottom cannot hang in space over an abrupt change of grade.
  for (let s = 221; s < 856; s += 4 + 5 * rng()) {
    const side = rng() > 0.5 ? 1 : -1
    const cut = track.branch(s)
    const route = cut?.side === side ? cut.route : 0
    const x = (route ? CUT_WIDTH : HALF_WIDTH) + 1.95 + rng() * 4.86
    const p = track.sample(s, side * x, route)
    const f = frame([p.x, 0, p.z], p.heading + 1.07 + 0.92 * rng())
    const len = 1.6 + 4.4 * rng()
    const radius = 0.071 + rng() ** 2 * 0.32
    const first = f(-0.5 * len, 0),
      tip = f(0.5 * len, 0)
    first[1] = soil(first[0], first[2]) + radius * 0.16
    tip[1] = soil(tip[0], tip[2]) - radius * 0.34
    if (abs(first[1] - tip[1]) > 1.7) continue
    if ((first[1] + tip[1]) * 0.5 > soil(p.x, p.z) + radius * 0.59) continue
    const width = radius * (0.52 + 0.34 * rng())
    b.beam(first, tip, radius, width, 0xb8a88b, compact ? 6 : 9, 'bark', 127)
    for (const [point, r] of [
      [first, radius],
      [tip, width]
    ]) {
      const d = point === first ? 1 : -1
      const end = [
        point[0] + d * (tip[0] - first[0]) * 0.006,
        point[1],
        point[2] + d * (tip[2] - first[2]) * 0.006
      ]
      b.beam(point, end, r, 0.01, 0x856143, 7, 'trim', 102)
    }
    const j = rng() - 0.5
    const branch = f(len * j * 0.79, 0, 0)
    branch[1] = (first[1] + tip[1]) * 0.5 + j * 0.79 * (tip[1] - first[1])
    const stub = f(len * j * 0.79 + 0.29, branch[1] + radius * 2.25, 0.23)
    b.beam(branch, stub, radius * 0.44, 0.027, 0x82685d, 5, 'bark', 127)
    if (radius > 0.17) soil.shade(p.x, p.z, min(3, len * 0.65), 0.31)
    yield
  }
  return function* cast(light) {
    const quad = [0, 1, 2, 0, 2, 3]
    for (let i = 0; i < crowns.length; i++) {
      if (i % 512 === 0) yield
      light.draw(crowns[i], quad, 6)
    }
    crowns.length = 0
  }
}
