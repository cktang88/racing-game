import * as T from 'three'
import { clamp, mix } from './lido-batch.js'
import { swashSteps } from './lido-swash.js'

const { sin, cos, max, atan2 } = Math
const { smoothstep } = T.MathUtils

// Use the same scans and 1.8 m tiles as the tyre surface. Only the road
// has a wear atlas. The wet fringe reflects more of the sky than the berm.
function sand(group, b) {
  const road = group.children.find(
    m => m.material?.userData?.deck === 'beach' && !m.material.transparent
  )?.material
  const dye = {
    color: road?.color ?? 0xdeb889,
    vertexColors: true,
    side: T.DoubleSide,
    map: road?.map ?? null
  }
  function finish(wet) {
    if (!road?.normalMap) return new T.MeshLambertMaterial(dye)
    return new T.MeshStandardMaterial({
      ...dye,
      aoMap: road.aoMap,
      aoMapIntensity: wet ? 0.24 : 0.75,
      normalMap: road.normalMap,
      normalScale: new T.Vector2().setScalar(wet ? 0.24 : 0.95),
      roughness: wet ? 0.49 : 1,
      roughnessMap: road.roughnessMap
    })
  }
  b.materials.dune = finish(false)
  b.materials.strand = finish(true)
}

// Close to the harbour the inside turn has a radius below 50 m. Pull
// back the toe of the beach before the radials can fold over each other.
// Distances are measured outwards, from the centre of the racing line.
export function sandProfile(track, s) {
  const p = track.sample(s)
  const shore =
    40.2 + 7.8 * smoothstep(s, 730, 751) + 3.25 * sin(0.094 * s) + 1.27 * sin(0.22 * s) + 0.44 * sin(0.58 * s)
  const palms = 1 - smoothstep(s, 737, 750)
  const ridge = 11.4 + 3.45 * palms + 0.36 * sin(0.58 * s)
  const height = p.y - 0.27 + 0.15 * sin(0.32 * s) + 0.079 * sin(0.71 * s)
  const length = shore - 7 - ridge
  // A compacted crown leads into wind hollows above the reach of spray.
  // Meet the intertidal gradient exactly at the bottom of the slope.
  function elevation(d) {
    if (d >= shore - 7) return (shore - d) * 0.108
    if (d < ridge) {
      const pile = 0.047 + 0.012 * sin(s * 1.6)
      const start = mix(-0.026, pile, clamp((d - 8.86) / 0.27))
      return mix(p.y + start, height, smoothstep(d, 9.23, ridge))
    }
    const u = clamp((d - ridge) / length)
    const hollows =
      0.166 * sin(s * 0.46 + 0.51 * d) + 0.091 * cos(0.71 * d - 0.39 * s) + 0.032 * sin(0.83 * s + 1.79 * d)
    return (
      mix(height, 0.756, u) -
      (height - 0.756 - 0.108 * length) * u ** 4 * (1 - u) +
      16 * (u * (1 - u)) ** 2 * hollows * (1 - 0.65 * palms)
    )
  }
  const dx = -cos(p.heading),
    dz = -sin(p.heading)
  function point(d, lift = 0) {
    return [p.x + dx * d, elevation(d) + lift, p.z + dz * d]
  }
  return { p, s, dx, dz, point, shore, ridge, elevation }
}

function endFace(b, row) {
  const foot = row.map(([x, , z, u]) => [x, -0.35, z, u * 5, 0, 0.36])
  const top = row.map(([x, y, z, u]) => [x, y, z, u * 5, y * 0.27, 0.82])
  b.sheet([foot, top], 0xae9374, 'masonry')
}

// A low drift climbs towards the lemon terraces. The top meets the
// original orchard height so the existing trees retain their footing.
export function orchardDune(s, distance, wall) {
  const lift = smoothstep(s, 752, 757) * (1 - smoothstep(s, 852, 857))
  const width = 3.62 + 0.15 * sin(0.33 * s) + 0.12 * sin(0.7 * s)
  const t = clamp((distance - 9.5) / width)
  const crest = 0.061 + 0.057 * sin(0.55 * s) + 0.064 * cos(s * 0.92)
  const y =
    mix(-0.076, wall + crest, t * 0.82 + 0.18 * t * t * (3 - 2 * t)) +
    0.037 * sin(s * 1.59 + distance * 1.38) * t
  return mix(-0.31, y - 0.46 * smoothstep(distance, 12.98, 14.18), lift)
}

// The profile extends under the existing shoulder from both sides of
// the road. Pin UVs at the seam then subtract the length saved by taking
// the inside of the bend, so the grains do not compress at the waterline.
export function* coveSteps(group, b, track, start, end, shoulder) {
  if (group) sand(group, b)
  const period = track.length / Math.round(track.length / 18)
  const sections = Math.ceil((end - start) / 0.83)
  const dry = [],
    wet = [],
    bank = [],
    apron = []
  const profiles = []
  const entry = 714
  const entrySections = Math.ceil(start - entry)
  for (let i = -entrySections; i <= sections; i++) {
    if (i % 30 === 0) yield
    const s = i < 0 ? mix(start, entry, -i / entrySections) : mix(start, end, i / sections)
    const profile = sandProfile(track, s)
    const { p, shore, ridge, point } = profile
    const arc = atan2(sin(p.heading - 2.67), cos(p.heading - 2.67))
    const row = []
    function sample(d, paint = 0xfffffc, shade = 1) {
      const [x, y, z] = point(d)
      const grit = 0.93 + 0.044 * sin(x * 0.68 + z * 0.47) + 0.024 * sin(1.8 * z - x * 1.7)
      return [x, y, z, 0.5 - d / 18, (s + arc * max(0, d - 10.46)) / period, grit * shade, paint]
    }
    row.push(
      sample(8.86, 0xfaf8ef, 0.5),
      sample(9.13, 0xfffcfa, 0.59),
      sample(9.65, 0xfffdfb, 0.82),
      sample(10.4)
    )
    // The first few metres are still alongside the market. Stop at the
    // foot of its paving instead of running a bank through the stalls.
    if (i <= 0) {
      const lip = sample(10.85)
      lip[1] = p.y - 0.39
      apron.push([...row, lip])
      if (i < 0) continue
    }
    row.push(sample(ridge))
    profiles.push(profile)
    for (let j = 1; j <= 11; j++) row.push(sample(mix(ridge, shore - 7, j / 11)))
    row.push(sample(shore - 5.7, 0xf9f5ee), sample(shore - 5, 0xe3dddb, 0.87))
    dry.push(row)
    // Blend the final market slab into the dune without a vertical step.
    // Its seaward outer edge drops another 9 cm across the six metres.
    if (i === 0) {
      for (let j = 3; j <= 5; j++) {
        const d = (0.5 - row[j][3]) * 18
        row[j][1] = p.y - 0.28 - 0.09 * clamp((d - 10.15) / 6.15)
      }
    }
    const tide = [
      row.at(-1),
      sample(shore - 4.54, 0xd4d4d9, 0.65),
      sample(shore - 3.2, 0xcbcbd1, 0.59),
      sample(shore - 1.2, 0xc4c9d1, 0.54),
      sample(shore, 0xa8d5e3, 0.52)
    ]
    wet.push(tide)
    if (i === 0 || i === sections) endFace(b, row.concat(tide.slice(1)))

    if (s < 752 || s > 857) continue
    const inland = []
    const wall = shoulder(s)
    for (const d of [9.26, 9.6, 10.25, 11.1, 11.8, 12.37, 12.82, 13.15, 13.58, 14.18]) {
      const y = d === 9.26 ? -0.19 : orchardDune(s, d, wall)
      const shade =
        0.94 -
        0.27 * smoothstep(d, 11.4, 13.14) -
        0.31 * (1 - smoothstep(d, 9.45, 10.18)) +
        0.061 * sin(s * 1.34 + d)
      inland.push([
        p.x + cos(p.heading) * d,
        p.y + y,
        p.z + sin(p.heading) * d,
        0.5 + d / 18,
        s / period,
        shade
      ])
    }
    bank.push(inland)
  }
  b.sheet(dry.reverse(), 0xffffff, 'dune')
  b.sheet(wet.reverse(), 0xffffff, 'strand')
  b.sheet(apron.reverse(), 0xffffff, 'dune')
  b.sheet(bank, 0xfbf2de, 'dune')
  const wind = group?.children.find(m => m.material?.name === 'sky')?.material.uniforms.wind.value
  if (wind) yield* swashSteps(b, profiles, wind.toArray(), b.materials.dune.isMeshLambertMaterial)
}
