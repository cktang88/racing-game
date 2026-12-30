import * as T from 'three'
import { frame, MID, randomSource } from './lido-batch.js'
import { tournament, tournaments } from './tournaments.js'
import { rails, hoofMarks } from './vale-tilt.js'
import { tribune } from './vale-tribune.js'
import { campSteps } from './vale-camp.js'
import { courseTextures } from './textures.js'

const { sin, cos, abs, min, exp } = Math

// A tilt is the central timber that separates the two mounted lanes.
// Local +X faces the road and +Z follows the charge away from the approach.
export function tiltFrame(track, station) {
  const site = tournament(station)
  const { x, y, z } = track.sample(site.station, site.side * site.offset)
  return { x, y: y + site.rise, z, yaw: site.yaw }
}

export function listsGround(track) {
  const fields = tournaments.map(({ station }) => {
    const { x, y, z, yaw } = tiltFrame(track, station)
    return { x, y, z, c: cos(yaw), s: sin(yaw) }
  })
  function clearing(px, pz) {
    for (const { x, z, c, s } of fields) {
      const u = (px - x) * c - (pz - z) * s
      const v = (px - x) * s + (pz - z) * c
      if (u > -16 && u < 12 && v > -49 && v < 41) return true
    }
    return false
  }
  // Cut a level shelf into the rising bank. The last few metres blend
  // back to the hillside. Leave the gutter flush with the racing line.
  function grade(px, pz, height, verge = 5) {
    for (const { x, y, z, c, s } of fields) {
      if (abs(px - x) > 55 || abs(pz - z) > 55) continue
      const u = (px - x) * c - (pz - z) * s
      const v = (px - x) * s + (pz - z) * c
      const edge = Math.max(u - 5.3, -13 - u, abs(v) - 38)
      const cap = y - 0.42 + Math.max(0, edge) * 0.9
      if (cap < height) return T.MathUtils.lerp(height, cap, T.MathUtils.smoothstep(verge, 2.2, 4.25))
    }
    return height
  }
  return { clearing, grade }
}

// Reuse the packed earth scans of the farm lane, avoiding its tyre wear
// projection. A rider follows a pair of narrow hoof lines down each side.
function footing(group, b, software) {
  const road = group.children.find(mesh => mesh.material?.userData?.deck === 'arena')?.material
  const base = { vertexColors: true, map: road?.map ?? null, side: T.DoubleSide }
  b.materials.tilt =
    !road?.normalMap || software
      ? new T.MeshLambertMaterial(base)
      : new T.MeshStandardMaterial({
          ...base,
          normalMap: road.normalMap,
          normalScale: road.normalScale,
          roughnessMap: road.roughnessMap,
          aoMap: road.aoMap,
          roughness: 1
        })
  return (road?.map?.repeat.x ?? 1) * 3.4
}

// Low clumps of trampled oat grass interrupt the seam between soil and
// meadow. The foot of every blade lies on the flat strip inside the rope.
function* margins(b, f, software) {
  const rand = randomSource(1043701)
  const stems = software ? 4 : 7
  for (const side of [-1, 1]) {
    let patch = 0
    for (let z = -34.59; z < 34.6; z += 0.11 + rand() * 0.28) {
      if (patch++ % 21 === 0) yield
      const x = side * (3.72 + 0.28 * sin(z * 0.93) + (rand() - 0.5) * 0.68)
      const height = (0.061 + 0.107 * rand()) * (1 + 0.37 * cos(z * 0.77))
      for (let i = 0; i < stems; i++) {
        const base = x + 0.17 * (rand() - 0.5)
        const v = z + 0.44 * (rand() - 0.5)
        const w = 0.007 + 0.015 * rand()
        const pale = rand()
        const color = pale > 0.89 ? 0xffdc89 : pale > 0.39 ? 0xc2bf63 : 0x999048
        b.face(
          [
            f(base - w, -0.016, v),
            f(base + w, -0.016, v + 0.051),
            f(base + 0.157 * (rand() - 0.36), height * (0.61 + rand() * 0.53), v + 0.14 * (rand() - 0.62))
          ],
          color,
          'trim',
          null,
          0.31,
          0.92,
          MID
        )
      }
    }
  }
}

export function* listsSteps(group, b, track, software, soil) {
  const scale = footing(group, b, software)
  const turf = group.getObjectByName('Bellfort · strip fields').material
  b.materials.grass = turf
  const timber = courseTextures(group).load('/road/timber.webp')
  timber.colorSpace = T.SRGBColorSpace
  timber.wrapS = timber.wrapT = T.RepeatWrapping
  timber.anisotropy = software ? 2 : 6
  // Normalise the naturally dark scan before applying each board's
  // stain, whitewash or red undercoat through the vertex colours.
  b.materials.listTimber = new T.MeshLambertMaterial({
    map: timber,
    vertexColors: true,
    side: T.DoubleSide,
    color: new T.Color(5.51, 6.29, 7.56)
  })
  const courts = []
  for (const { station } of tournaments) {
    const field = tiltFrame(track, station)
    courts.push(yield* enclosure(group, b, software, soil, scale, field, station))
  }
  return (camera, scale, frustum, ages) => {
    for (const update of courts) update(camera, scale, frustum, ages)
  }
}

function* enclosure(group, b, software, soil, scale, { x, y, z, yaw }, station) {
  const f = frame([x, y, z], -yaw)
  const lanes = [],
    near = [],
    far = [],
    rng = randomSource(876887)
  const rows = software ? 76 : 140
  for (let i = 0; i <= rows; i++) {
    if (i % 24 === 0) yield
    const v = 35 - (i * 70) / rows
    const row = []
    for (const u of [
      -3.4, -2.5, -1.78, -1.4, -1.14, -0.9, -0.56, -0.14, 0, 0.14, 0.56, 0.9, 1.14, 1.4, 1.78, 2.5, 3.4
    ]) {
      const hoof = abs(u) - 1.14 + 0.12 * sin(v * 0.46 + u)
      const groove = exp(-18 * hoof * hoof) * (0.7 + 0.3 * sin(v * 3.8))
      const rim = abs(u) > 2 ? 0.27 * sin(0.4 * v + u) + 0.12 * sin(1.05 * v + u) + 0.23 * (rng() - 0.5) : 0
      const fade = T.MathUtils.smoothstep(abs(v) + u * u * 0.16, 30, 35)
      const light = (0.83 + 0.21 * rng()) * (1 - 0.27 * groove - 0.62 * exp(-32 * u * u)) * (1 - 0.37 * fade)
      row.push([...f(u + rim, 0, v), u / scale, v / scale, light, abs(u) > 3 ? 0xc2a365 : 0xffd8a5])
    }
    lanes.push(row)
    const grass = (u, height = 0, point = f(u, height, v)) => {
      const [px, py, pz] = point
      return [px, py, pz, px / 6.7, (pz + 0.39 * py) / 6.7, 0.71 + 0.27 * rng()]
    }
    const toe = u => {
      const [px, , pz] = f(u, 0, v)
      return grass(u, soil(px, pz) - y - 0.42)
    }
    // The road wraps back towards each end of the straight enclosure.
    // Keep the grassy slope on the verge even beside the shortcut.
    near.push([grass(0, 0, row.at(-1)), grass(4.62 + 0.11 * sin(v)), toe(6.95 + 0.12 * sin(v * 0.39))])
    far.push([
      toe(-20 - 1.61 * sin(v * 0.17)),
      grass(-11.46 - 0.31 * sin(v * 0.56)),
      grass(-4.64),
      grass(0, 0, row[0])
    ])
  }
  b.sheet(lanes, 0xffe1b0, 'tilt')
  b.sheet(near, 0xcbe38c, 'grass')
  b.sheet(far, 0xd8de8c, 'grass')
  // Both runouts descend all the way into the existing land. Share the
  // perimeter vertices so even the low-resolution grid has no open edges.
  for (const i of [0, rows]) {
    const edge = [...far[i].slice(0, -1), ...lanes[i], ...near[i].slice(1)]
    const crest = edge.map(([px, py, pz]) => [px, py, pz, px / 6.7, pz / 6.7, 1])
    const foot = crest.map(([px, py, pz]) => {
      const sign = i ? -1 : 1
      px += sign * 8 * sin(yaw)
      pz += sign * 8 * cos(yaw)
      return [px, min(py - 0.6, soil(px, pz) - 0.39), pz, px / 6.7, pz / 6.7, 0.64]
    })
    b.sheet(i ? [crest, foot] : [foot, crest], 0xb9d576, 'grass')
  }
  yield* rails(b, f, yaw, software)
  yield* hoofMarks(b, f, software)
  yield* margins(b, f, software)
  yield* campSteps(b, f, yaw, software, station !== tournaments[0].station)
  return yield* tribune(group, b, f, yaw, software, station)
}
