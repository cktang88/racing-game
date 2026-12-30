import * as T from 'three'
import { frame, MID, randomSource } from './lido-batch.js'
import { rails, hoofMarks } from './vale-tilt.js'
import { tribune } from './vale-tribune.js'
import { campSteps } from './vale-camp.js'
import { courseTextures } from './textures.js'

const { sin, cos, abs, min, exp } = Math

// A tilt is the central timber that separates the two mounted lanes.
// A Three.js Y rotation puts the road on the +X side of the enclosure.
// +Z points towards approaching drivers. Both lanes use a level surface.
export const tiltStation = 2964
export const tiltSide = -1
export function tiltFrame(track) {
  const { x, y, z } = track.sample(tiltStation, 17.5 * tiltSide)
  return { x, y: y + 0.73, z, yaw: 1.42 }
}

export function clearLists(track) {
  const { x, z, yaw } = tiltFrame(track)
  const c = cos(yaw),
    s = sin(yaw)
  return (px, pz) => {
    const u = (px - x) * c - (pz - z) * s
    const v = (px - x) * s + (pz - z) * c
    return u > -16 && u < 7 && abs(v) < 41
  }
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
  const { x, y, z, yaw } = tiltFrame(track)
  const f = frame([x, y, z], -yaw)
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
    // Flare the embankment with the opening bend so the long straight
    // shoulder dissolves into the field before the road curls away.
    const toeX = 6.2 + 0.002 * (v + 14) ** 2 + 0.005 * Math.max(v - 8, 0) ** 2
    near.push([grass(0, 0, row.at(-1)), grass(4.62 + 0.11 * sin(v)), toe(toeX + 0.12 * sin(v * 0.39))])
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
  yield* campSteps(b, f, yaw, software)
  return yield* tribune(group, b, f, yaw, software)
}
