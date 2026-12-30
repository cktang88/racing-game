import { finishBuild } from './build-steps.js'
import { at, frame, tau, mix, randomSource, NEAR, MID } from './lido-batch.js'
import { isTown, exposed, reserve } from './lido-land.js'
import { LIDO_SUN } from './daylight.js'
import { shadows } from './lido-shade.js'

const { cos, sin, min, abs, floor } = Math
const white = 0xffffea
const sun = Math.atan2(LIDO_SUN[2], LIDO_SUN[0])
const altitude = LIDO_SUN[1] / Math.hypot(LIDO_SUN[0], LIDO_SUN[2])
const leafUV = Array.from({ length: 16 }, (_, i) => {
  const u = (i % 4) * 0.25,
    v = (3 - (i >> 2)) * 0.25
  return [u + 0.003, v + 0.003, u + 0.247, v + 0.247]
})

export function nursery(b, track, seed = 90139) {
  const { face, sheet, beam } = b
  const rand = randomSource(seed)
  const pick = a => a[floor(rand() * a.length)]
  const { cast, contact } = shadows(b, track)

  // A volume of interleaved, tilted boughs. The most exposed tips take
  // their colour from the sun side of the canopy.
  function foliage(p, w, h, tile, layers = 3, shade = 1, detail = 0, finish = 'leaf') {
    const yaw = rand() * tau
    if (tile < 5) shade *= tile === 3 ? 0.64 : 0.71
    const tex = leafUV[tile]
    const hue = tile === 2 ? 0xc7ccaa : pick([0xd9d9b7, 0xecf8d2, 0xffffe3, 0xf1e7ba, 0xe4eccd])
    for (let i = 0; i < layers; i++) {
      const a = yaw + (i * Math.PI) / layers,
        level = shade * (0.89 + 0.21 * rand())
      const f = frame(p, a)
      const lean = w * (rand() - 0.5) * 0.48
      const base = w * (0.82 + 0.25 * rand())
      const top = h * (0.87 + 0.23 * rand())
      const angle = w * (rand() - 0.5) * 0.68
      // In the baked broadleaf cells the root lies at (0.5, 0.21).
      // Pivot every card about that branch joint, including tilted ones.
      const rooted = tile <= 4 && tile !== 3
      const t = rooted ? (0.21 - 0.012) / 0.976 : 0
      const y = rooted ? (-top * t) / (1 - t) : -0.085 * h
      const offset = lean * t
      const z = rooted ? (-angle * t) / (1 - t) : -angle
      face(
        [
          f(-base - offset, y, z),
          f(base - offset, y, z),
          f(base + lean - offset, top, angle),
          f(-base + lean - offset, top, angle)
        ],
        hue,
        finish,
        tex,
        0.39 * level,
        level,
        detail
      )
    }
  }
  function bush(p, w, h, tile, detail = 0) {
    foliage(p, w, h, tile, 3, 0.9, detail)
    for (let j = 0; j < 3; j++) {
      const a = j * 2.09 + rand()
      foliage(
        [p[0] + w * 0.53 * cos(a), p[1], p[2] + w * 0.53 * sin(a)],
        w * 0.68,
        h * (0.48 + 0.42 * rand()),
        tile,
        2,
        0.79 + 0.24 * cos(a - sun),
        detail
      )
    }
  }
  function cypress(p, h) {
    const w = h * (0.093 + 0.055 * rand())
    beam(p, [p[0], p[1] + h * 0.42, p[2]], 0.114, 0.068, 0x6b5140, 5)
    // Assemble a taper from overlapping sprays. A single metre-wide
    // cluster scaled to tree height used to smear needles into stripes.
    const lean = 0.42 * w * sin(p[0] * 0.34)
    for (let i = 0; i < 3; i++) {
      const offset = h * (0.06 + i * 0.25)
      foliage(
        [p[0] + lean * i * 0.5, p[1] + offset, p[2]],
        w * (1 - i * 0.19),
        h * 0.47,
        3,
        2,
        0.52 + 0.16 * i
      )
    }
    for (let i = 0; i < 5; i++) {
      const a = tau * i * 0.39,
        t = (0.72 * i) / 5
      const r = w * (1 - t)
      foliage(
        [p[0] + r * 0.58 * sin(a), p[1] + h * (t + 0.14), p[2] + r * 0.58 * cos(a)],
        r * 0.54,
        h * (0.28 + 0.072 * sin(p[2] + i)),
        3,
        2,
        0.73 + 0.18 * cos(a - sun),
        MID
      )
    }
  }
  function palm(p, h, yaw, s) {
    // A curved stem with the weight of the growing crown pulling it back
    // upright. The cross-section swells into the retained petiole bases.
    const scale = h / 10
    const lean = scale * (0.32 + 2.25 * rand())
    const rows = []
    function trunk(t) {
      const w = lean * t * t * (2.6 - 1.6 * t)
      return [p[0] + w * cos(yaw) + 0.13 * sin(t * 5), p[1] + h * t, p[2] + w * sin(yaw) + 0.16 * sin(t * 3)]
    }
    const bark = pick([0xb99e7d, 0xd6bb96, 0xefdbc2, 0xe7c9a2])
    for (let j = 0; j <= 9; j++) {
      const t = j / 9
      const [x, y, z] = trunk(t)
      const r = (0.24 + 0.12 * (1 - t) + 0.17 * (1 - t) ** 8 + 0.28 * t ** 13) * (0.88 + scale * 0.16)
      const row = []
      for (let i = 0; i <= 8; i++) {
        const a = (tau * i) / 8
        row.push([
          x + sin(a) * r,
          y,
          z + cos(a) * r,
          i / 8,
          t * h * 0.49,
          min(1, 0.43 + 3 * t, 0.28 + 3.6 * (1 - t)) * (0.84 + 0.16 * cos(a + 3 * t))
        ])
      }
      rows.push(row)
    }
    sheet(rows, bark, 'bark')
    const head = trunk(1)
    const [cx, cy, cz] = head
    const n = 25 + floor(rand() * 8)
    const wind = 0.08 + rand() * 0.28
    const spread = 0.11 * sin(cx + 0.63 * cz)
    // Date palms open in a spiral. Old leaves hang close to the stem,
    // broad blades arch outward and new spears stand almost upright.
    for (let i = 0; i < n; i++) {
      const t = i / n,
        a = 2.39996 * i + yaw,
        dry = t < 0.13
      const size = (4.48 + 1.41 * rand()) * scale ** 0.63
      const length = size * (dry ? 0.54 : 1 - (0.56 + 0.65 * spread) * t ** 5)
      const droop = 1.21 + 0.69 * rand()
      const start = (dry ? -0.73 : 1.45 - 1.83 * (1 - t) ** 1.32) + 0.43 * (rand() - 0.5) - spread
      const turn = droop * (dry ? 0.79 : 1 - 0.83 * t ** 3)
      const width = scale ** 0.45 * (0.61 + 0.29 * rand()) * (dry ? 0.65 : 1 - 0.36 * t ** 5)
      const twist = 0.58 * (rand() - 0.5)
      const tile = dry ? 10 : i % 3 ? 8 : 9
      const baseSin = sin(start),
        baseCos = cos(start),
        drift = wind * sin(a - sun)
      const color = dry ? 0xb4a580 : pick([0xacd2ba, 0x95bcac, 0xd5c58e, 0xb4cfb3, 0xe5e6cd])
      const [u, v, U, V] = leafUV[tile]
      const lines = []
      for (let j = 0; j <= 5; j++) {
        const r = j / 5
        // Integrate a circular arc, then sweep it in the onshore wind.
        const slope = start - turn * r
        const rise = cos(slope),
          drop = sin(slope)
        const along = (length * (baseSin - drop)) / turn
        const y = cy + (length * (rise - baseCos)) / turn + 0.58 * (t - 0.65)
        const angle = a + r * r * drift
        const facing = cos(angle - sun),
          side = sin(angle - sun)
        const forward = cos(angle),
          lateral = sin(angle)
        const roll = twist + 0.18 * sin(a + r * 3)
        const row = []
        for (let q = -1; q <= 1; q++) {
          // Fold each blade along its central rib in the local tangent plane.
          const fold = (0.44 * abs(q) + q * roll) * width
          const radius = along + fold * drop
          const lit = altitude * rise - facing * drop + side * (q * 0.57 + roll)
          const light = (0.22 + 0.37 * t + 0.66 * Math.max(lit, 0)) * (0.43 + 0.75 * r)
          row.push([
            cx + radius * forward + q * width * lateral,
            y - fold * rise,
            cz + radius * lateral - q * width * forward,
            mix(u, U, 0.5 + 0.5 * q),
            mix(V, v, r),
            light
          ])
        }
        lines.push(row)
      }
      sheet(lines, color, 'leaf')
    }

    // Old broken frond bases form the deeper collar below the green crown.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      const f = frame([cx, cy - 0.32, cz], a)
      face(
        [f(-0.2, -0.18, 0.16), f(0.2, -0.18, 0.16), f(0.09, 0.26, 0.56), f(-0.08, 0.34, 0.48)],
        0x785531,
        'trim',
        null,
        0.47,
        1,
        NEAR
      )
    }
    cast(p, head, s, 4 * scale ** 0.64, 0)
  }

  // Stone pines fork high above a clear trunk. Multiple crowns break up
  // the broad parasol shape and cast separate patches of light underneath.
  function pine(p, h, s) {
    const r = h * 0.32
    const yaw = rand() * tau
    const f = frame(p, yaw)
    const elbow = f(0.45 * sin(yaw), h * 0.31, h * 0.047 * cos(yaw * 2))
    const tip = f(0.91 * sin(yaw * 2.17), h * 0.66, -0.89 * cos(yaw))
    beam(p, elbow, 0.31, 0.22, 0xab9986, 8, 'bark')
    beam(elbow, tip, 0.227, 0.078, 0xa49b87, 7, 'bark')
    const count = 5 + floor(rand() * 3)
    for (let j = 0; j < count; j++) {
      const a = j * 2.4
      const length = r * (0.55 + 0.42 * rand())
      const top = h * (0.58 + 0.19 * rand())
      const end = f(cos(a) * length, top, sin(a) * length)
      const fork = f(cos(a + 0.23) * length * 0.39, top * 0.73, sin(a + 0.23) * length * 0.39)
      beam(elbow, fork, 0.14, 0.104, 0x706153, 5)
      beam(fork, end, 0.113, 0.06, 0x756954, 5)
      const shade = 0.71 + 0.23 * cos(a + yaw - sun)
      foliage(end, r * 0.67, h * (0.27 + 0.16 * rand()), 0, 3, shade)
      for (let i = 0; i < 2; i++) {
        const u = a + i * 1.9 + yaw
        const tuft = [end[0] + cos(u) * r * 0.43, end[1] + 0.19 * h, end[2] + sin(u) * r * 0.43]
        foliage(tuft, r * 0.43, h * 0.184, 1, 2, shade + 0.18, MID)
        const joint = [end[0] + cos(u) * r * 0.34, end[1] - 0.055 * h, end[2] + sin(u) * r * 0.34]
        beam(fork, joint, 0.066, 0.032, 0x6a5238, 4, 'trim', MID)
        beam(joint, tuft, 0.034, 0.013, 0x644635, 4, 'trim', MID)
        const spray = frame(joint, u)
        // Thin compound leaves break up the underside in the near view.
        face(
          [spray(-0.68, 0), spray(0.91, -0.36), spray(0.96, 0.92, 0.28), spray(-0.73, 0.87, 0.28)],
          white,
          'leaf',
          leafUV[15],
          0.64,
          0.91,
          NEAR
        )
      }
    }
    foliage(tip, r * 0.88, h * 0.43, 0, 4, 0.92)
    if (s !== undefined) cast(p, tip, s, r * 1.6, 1)
  }
  // Pendulous sprays hang from the recess between two limestone beds.
  // Anchor both ends of the tuft inside the leafy crown above it.
  function ledge(s, x, y, r) {
    const p = track.sample(s, x - 2.12)
    const f = frame([p.x, p.y + y, p.z], p.heading + Math.PI * 0.5)
    const a = sin(0.723 * s + 1.4 * y)
    const w = 0.78 + r * 0.34
    const drop = 0.57 + 1.77 * abs(sin(0.417 * s + x))
    const l = drop * (0.62 + 0.34 * a)
    face(
      [f(-w * 0.69, -drop, -0.4), f(w * 0.7, -l, -0.57), f(w, 1.27, 0.42), f(-w, 1.15, 0.49)],
      0x9da85a,
      'leaf',
      leafUV[12],
      0.47,
      0.95
    )
  }
  return { foliage, bush, cypress, palm, pine, contact, ledge }
}

export function orchards(track, land, stone, n, plots) {
  return finishBuild(orchardSteps(track, land, stone, n, plots))
}

export function* orchardSteps(track, land, stone, n, { blocksDoor }) {
  let count = 0
  const rand = randomSource(55203)
  const { palm, bush, cypress, pine, contact, foliage } = n
  for (const [x, y, z] of land.groves) {
    if (++count % 16 === 0) yield
    const w = 3.6 + rand() * 3.26
    foliage([x, y, z], w, w * 1.94, rand() < 0.5 ? 0 : 2, 2, 0.71 + rand() * 0.28)
  }
  for (const [x, y, z, high, offshore, s, offset, shelf] of stone.ledges) {
    if (++count % 16 === 0) yield
    const r = offshore ? 1.93 + rand() * 1.86 : high ? 2.82 + rand() * 3.7 : 1.46 + rand() * 2.57
    foliage(
      [x, y, z],
      r,
      r * ((offshore ? 0.54 : high ? 0.69 : 0.48) + 0.75 * rand()),
      rand() < 0.7 ? 0 : 2,
      3,
      (offshore ? 0.58 : 0.79) + rand() * 0.19,
      0,
      offshore ? 'isletLeaf' : 'leaf'
    )
    if (high && rand() > 0.82) cypress([x, y - 0.3, z], 4 + rand() * 7)
    if (!high && !offshore && sin(0.431 * s + shelf) > 0.17) n.ledge(s, offset, shelf, r)
  }
  // Walk both ways along the planter to the closest open position.
  // Keep paired cypresses separated even near the wider stairs.
  const trunks = []
  function station(s, d) {
    for (let i = 0; i <= 32; i++) {
      const offset = Math.ceil(i / 2) * 0.96
      const t = s + (i % 2 ? offset : -offset)
      if (trunks.some(other => abs(other - t) < 1.75)) continue
      if (blocksDoor(land.point(t, d), 1.35)) continue
      trunks.push(t)
      return t
    }
    return s
  }
  for (let s = 0; s < track.length; s += 13 + rand() * 8) {
    if (++count % 16 === 0) yield
    if (reserve(s)) continue
    let t = s
    if (isTown(s) && rand() < 0.5) {
      t = station(s, 17.1)
      cypress(land.point(t, 17.1, -0.33), 6.4 + 4 * rand())
      cypress(land.point(station(s + 3.3, 16.7), 16.7, -0.3), 4.7 + rand() * 5.4)
    } else if (exposed(s)) {
      if (rand() >= 0.57) continue
      t = station(s, 14.6)
      cypress(land.point(t, 14.6, -0.23), 4.5 + rand() * 6.4)
      contact(land.point(t, 14.6), track.sample(t).heading, 1.9, 2.1)
      continue
    } else if (rand() < 0.56) {
      t = station(s, 17.1)
      pine(land.point(t, 17.1, -0.33), 7 + rand() * 4.48, t)
    } else {
      t = station(s, 15.67)
      const heading = track.sample(t).heading
      palm(land.point(t, 15.67, -0.26), 7.8 + rand() * 4.7, heading + 0.51 * sin(t), t)
      contact(land.point(t, 15.67), heading, 3, 2.9)
      continue
    }
    contact(land.point(t, 17.1), track.sample(t).heading, 3, 2.9)
  }
  for (let s = 0; s < track.length; s += 3.65 + rand() * 3.65) {
    if (++count % 16 === 0) yield
    if (reserve(s)) continue
    const p = land.point(s, 13.73, -0.19)
    const h = track.sample(s).heading
    const tile = rand() < 0.15 && isTown(s) ? (rand() < 0.69 ? 5 : 7) : rand() < 0.78 ? 4 : 2
    if (rand() > 0.17) {
      const scale = blocksDoor(p, 1.4) ? 0.41 : 1
      bush(p, (1.21 + rand() * 0.66) * scale, (0.85 + rand() * 1.57) * scale, tile)
      contact(land.point(s, 13.7), h, 2.6, 2.8)
    }
    if (rand() < 0.47) {
      // Beyond the last villa there is no wall for hanging flowers. Set
      // the roots back in the low scrub behind the ridge instead.
      const dune = s > 756 && s < 853
      const q = at(track, s, dune ? 13.37 : 11.68, land.shoulder(s) - (dune ? 0.35 : 0.85))
      foliage(q, 1.32 + 0.54 * rand(), dune ? 1.31 : 1.79, rand() < 0.52 ? (dune ? 2 : 12) : 4, 2, 0.96, MID)
    }
    for (let j = 0; j < 4; j++) {
      const x = 12.76 + rand() * 0.57,
        t = s + j
      foliage(
        land.point(t, x, -0.108),
        0.49 + rand() * 0.49,
        0.57 + rand() * 0.55,
        rand() < 0.27 ? 13 : rand() < 0.31 ? 6 : 11,
        2,
        0.94,
        NEAR
      )
    }
  }
  // Alternate loose pairs and long views over open water.
  for (const s of [
    12, 34, 56, 84, 141, 171, 186, 195, 557, 578, 607, 620, 649, 697, 727, 736, 1248, 1274, 1323, 1336, 1428,
    1455, 2248, 2258, 2333, 2365, 2446, 2473, 2582, 2613, 2621, 2685, 2707, 2743
  ]) {
    const p = track.sample(s)
    palm(at(track, s, -14.53, -0.49), 6.5 + rand() * 5.79, p.heading + Math.PI + 0.71 * rand(), s)
    contact(at(track, s, -14.53, -0.312), p.heading, 1.8, 2.1)
    if (rand() > 0.41) bush(at(track, s + 1, -14.53, -0.48), 1.28, 1.27, rand() < 0.5 ? 4 : 5)
  }
}

// The old lemon plots climb the gap between the last villa and each
// limestone outcrop. Low stone walls follow the contours with planting
// on a narrow shelf behind the coping. Keep roots below the cut, even
// where the underlying hillside descends steeply towards the road.
function citrusTerraces(b, track, land, n) {
  const rand = randomSource(43581)
  for (const [start, end, height] of [
    [789, 805, 12],
    [787, 809, 15.7],
    [783, 813, 20.5],
    [781, 814, 24.8],
    [780, 817, 29],
    [784, 818, 34.8],
    [783, 815, 39.4],
    [780, 816, 43.9],
    [1213, 1230, 21],
    [1212, 1232, 25]
  ]) {
    const length = end - start
    const count = Math.ceil(length / 2.7)
    const row = []
    for (let j = 0; j <= count; j++) {
      const s = mix(start, end, j / count)
      // Follow each contour inland as the hillside dips. A wall climbs
      // only a little along its length so the plots can hold water.
      const y = height + 0.25 * sin(0.14 * s + height)
      let lo = 21,
        hi = 67
      for (let k = 0; k < 6; k++) {
        const mid = (lo + hi) * 0.5
        if (land.point(s, mid)[1] < y - 1.65) lo = mid
        else hi = mid
      }
      row.push({ s, d: (lo + hi) * 0.5, y })
    }
    const beds = [[], [], [], [], []]
    let along = 0
    for (let j = 0; j <= count; j++) {
      const { s, d: x, y: h } = row[j]
      const prev = row[j ? j - 1 : 0],
        next = row[j < count ? j + 1 : count]
      const d = (2 * x + prev.d + next.d) * 0.25
      const p = track.sample(s, d)
      if (j) along += Math.hypot(p.x - beds[1][j - 1][0], p.z - beds[1][j - 1][2])
      const facing = cos(p.heading - sun)
      const tint = 0.95 - 0.15 * facing
      function point(x, offset, v, shade) {
        const q = track.sample(s, d + x)
        return [q.x, h + offset, q.z, along * 0.21, v, shade]
      }
      beds[0].push(point(-0.37, -7, -1.47, 0.22))
      beds[1].push(point(0, -0.25, -0.052, tint))
      beds[2].push(point(-0.08, 0, 0, tint * 1.39))
      beds[3].push(point(0.64, 0, 0.15, 0.84))
      beds[4].push(point(5.7, -1.4, 1.26, 0.36))
      const cypress = rand() < 0.075
      const stem = track.sample(s, d + 1 + rand() * 0.79)
      const width = cypress ? 1.12 : 2.14 + rand() * 1.33
      const crown = cypress ? 6.84 + 3 * rand() : 3.42 + 1.58 * rand()
      const tile = cypress ? 3 : rand() > 0.31 ? 4 : 2
      n.foliage([stem.x, h - 0.52, stem.z], width, crown, tile, 3, tint)
      if (rand() < 0.51) n.foliage([p.x, h - 2.05, p.z], 1.52, 2.61, rand() < 0.87 ? 12 : 5, 2, tint)
      if (height < 15) {
        n.foliage(land.point(s, d - 2.1, -1.03), 2.17, 2.98, rand() < 0.86 ? 4 : 5, 2, tint)
      }
    }
    b.sheet(beds, 0xf6e6ca, 'masonry')
  }
}

// Bougainvillea cascades over successive terraces. Fine privet and
// jacaranda branches break up the heavier silhouettes near the road.
export function* gardens(b, track, land, n, { occupied, blocksDoor }) {
  const rand = randomSource(71857)
  let station = 0
  for (let s = 0; s < track.length; s += 2.86 + rand() * 2.7) {
    if (++station % 24 === 0) yield
    if (reserve(s)) continue
    const town = isTown(s)
    const d = town ? 16.76 + rand() * 2.6 : 14.98 + rand() * 1.3
    const p = land.point(s, d, -0.23)
    const flower = town && rand() > 0.66
    const w = 1.58 + rand() * 0.82
    const h = 0.83 + rand() * 2.51
    const tile = flower ? (rand() > 0.23 ? 5 : 7) : rand() < 0.42 ? 0 : 4
    if (!blocksDoor(p, w * 0.73)) n.foliage(p, w, h, tile, 3, 0.97)
    if (town && rand() < 0.57) {
      const q = land.point(s + 0.68, 14.96, -0.11)
      const height = 0.84 + rand() * 0.74
      const leaf = rand() > 0.4 ? 4 : 12
      if (!blocksDoor(q, 1)) n.bush(q, 1.26, height, leaf, MID)
    }
    if (town || rand() > 0.59) continue
    const q = land.point(s, 12.57, 0.17)
    const f = frame(q, track.sample(s).heading + Math.PI * 0.5)
    for (let j = 0; j < 4; j++) {
      const x = (j - 2) * 0.48,
        h = 0.46 + rand() * 0.43
      b.face(
        [f(x - 0.34, 0), f(x + 0.34, 0), f(x + 0.39, h, 0.28), f(x - 0.41, h + 0.04, 0.24)],
        0xdff091,
        'leaf',
        j % 2 ? leafUV[15] : [0.547, 0.101, 0.684, 0.239],
        0.68,
        1,
        NEAR
      )
    }
  }
  // Mixed orchard rows follow the grade in the empty space between
  // foundations. Leave the lower windows of occupied plots visible.
  for (let s = 0; s < track.length; s += 3.7 + rand() * 2.1) {
    if (++station % 24 === 0) yield
    if (reserve(s) || exposed(s)) continue
    for (let d = 22; d < 61; d += 5.84) {
      const q = track.sample(s + rand() * 3.37, d + rand() * 2.75)
      if (occupied(q, 1.36)) continue
      const g = land.ground(q.x, q.z)
      if (g.d < d * 0.87) continue
      const p = [q.x, g.y - 1.41, q.z]
      const w = 2.51 + rand() * 1.88
      if (rand() < 0.11) n.foliage(p, 1.19, 7.7 + 3.86 * rand(), 3, 3, 0.82)
      else n.foliage(p, w, w * (1.25 + rand() * 0.86), rand() > 0.39 ? 0 : 2, 3, 0.78 + 0.24 * rand())
    }
  }
  citrusTerraces(b, track, land, n)
}
