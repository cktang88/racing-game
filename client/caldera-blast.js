import * as T from 'three'
import { blastBeats, cues } from './course-cues.js'
import { finishBuild } from './build-steps.js'
import { clamp, randomSource } from './lido-batch.js'
import { arc, fallingStone } from './stone-flight.js'
import { cloudSheet } from './caldera-clouds.js'
import { CALDERA_SUN } from './daylight.js'

const { min, max, sin, cos, exp } = Math
const slabs = 20
const count = compact => (compact ? 116 : 279)
const sun = new T.Vector3().fromArray(CALDERA_SUN).normalize()

// The exposed bedding planes split into thin, irregular flakes. The toe
// is broken away beneath a wider, sun-bleached face and a chipped rim.
function sandstone() {
  const edge = [
    [-1, -0.31],
    [-0.27, -0.91],
    [0.34, -0.78],
    [0.97, -0.23],
    [0.74, 0.3],
    [0.26, 1.1],
    [-0.54, 0.77],
    [-0.86, 0.26]
  ]
  const positions = [],
    tint = [],
    uv = [],
    triangles = []
  function vertex(x, y, z, k) {
    positions.push(x, y, z)
    tint.push(k, k * 0.97, k * 0.94)
    uv.push(0.44 + x * 0.29 + y * 0.13, 0.47 + z * 0.26 - y * 0.11)
  }
  vertex(0, 0.93, 0, 1.63)
  vertex(0, -0.95, 0, 0.78)
  for (let i = 0; i < edge.length; i++) {
    const [x, z] = edge[i]
    const bevel = 0.65 + 0.2 * cos(i * 4.1)
    vertex(x * 0.64 - 0.11, -0.86 + 0.12 * x, z * 0.73, 0.69)
    vertex(x * 0.99, -0.29 + 0.23 * z, z, 0.84)
    vertex(x * 0.94 + 0.09, 0.31 + 0.26 * x, z * 0.91, 1.04)
    vertex(x * bevel, 0.79 + 0.21 * x, z * bevel, 1.58)
    const a = 2 + i * 4,
      b = 2 + ((i + 1) % edge.length) * 4
    triangles.push(0, b + 3, a + 3, 1, a, b)
    for (let k = 0; k < 3; k++) triangles.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(triangles)
  const flakes = geo.toNonIndexed()
  flakes.computeVertexNormals()
  return flakes
}

// Both sites sit on the lip of a wash. A constant height above road
// level would put some of the charges metres above the ground.
export function* quarrySteps(track, ground, software) {
  const sites = new Map()
  for (const [kind, , station, side] of cues.caldera) {
    if (kind !== 'blast') continue
    const random = randomSource(9314 + station)
    function point(s, x, lift) {
      const p = track.sample(s, side * x)
      return new T.Vector3(p.x, (ground ? ground(p.x, p.z) : p.y - 1) + lift, p.z)
    }
    const row = blastBeats.map((start, i) => {
      const s = station + (side === 1 ? [-1, 2.7, 6.4, 10.1] : [0, 4.5, 9, 13.5])[i]
      const x = (side === 1 ? 17.6 : 18.5) + 0.73 * sin(i * 5.4)
      const p = point(s, x, 0)
      const { heading } = track.sample(s)
      const c = cos(heading),
        d = sin(heading)
      const power = (side === 1 ? [0.84, 1, 0.66, 0.83] : [0.61, 0.85, 1, 0.65])[i]
      const eddies = Array.from({ length: 30 }, (_, j) => ({
        angle: j * 2.4 + random() * 0.74,
        lift: 0.65 + 0.66 * random(),
        twist: 2 * random() - 1,
        size: 0.63 + 0.68 * random()
      }))
      return { p, x, s, c, d, start, power, eddies }
    })
    const pieces = []
    for (let i = 0; i < count(software); i++) {
      if (i % 32 === 0) yield
      const drill = row[i % 4]
      const large = i < slabs
      // The plates on the exposed lip clear the low blanket of powder.
      // Behind them, short hops break up the profile near the ground.
      const lip = i < row.length
      const r = lip
        ? 0.84 + 0.39 * random()
        : large
          ? 0.42 + 0.69 * random() ** 1.4
          : 0.056 + 0.33 * random() ** 2
      const h = r * (0.23 + 0.42 * random())
      const w = r * (0.62 + 0.65 * random())
      const s = drill.s + (random() - 0.5) * 3.6
      const x = drill.x + 1.9 * (random() - 0.5) - (lip ? 1.67 : 0)
      const origin = point(s, x, 0)
      const direction = lip ? -0.58 - 0.41 * random() : (random() - 0.47) * 2
      const spread = (large ? 6.4 : 11.2) * direction
      const toe = lip ? 12.8 + 0.79 * random() : 11.7 + 7.5 * random()
      const land = max(station + (side === 1 ? -2 : 0), s + spread)
      const hit = point(land, toe, h * 0.82)
      const rest = point(land + direction * 0.81, toe - 0.62, h * 0.87)
      const start = drill.start + 0.14 * random()
      const lift = (large ? 1.62 + 1.31 * random() : 1.23 + 2.32 * random()) * (0.59 + 0.41 * drill.power)
      const flight = min(lip ? [2.49, 2.94, 2.78, 2.41][i] + 0.08 * lift : lift, (4.67 - start) / 1.24)
      const bounce = max(0.37, flight * (0.13 + 0.11 * random()))
      const yaw = random() * 6.28
      const spin = ((2.7 + 3.7 * random()) * (random() < 0.5 ? -1 : 1)) / (0.63 + r)
      const color = new T.Color(random() < 0.46 ? 0xc7a88a : 0x967c6e).multiplyScalar(0.37 + 0.92 * random())
      pieces.push({ origin, hit, rest, r, h, w, start, flight, bounce, yaw, spin, color })
    }
    sites.set(station, { row, pieces, side, center: track.sample(station) })
  }
  return sites
}

export function quarryShow(group, track, software, fallback) {
  const sites = group.userData.quarries || finishBuild(quarrySteps(track, null, software))
  const stone =
    group.getObjectByName('Caldera · talus')?.material.clone() ||
    new T.MeshStandardMaterial({ vertexColors: true })
  stone.side = T.FrontSide
  stone.displacementMap = null
  const rubble = fallingStone(group, 'Caldera · quarry', stone, slabs, count(software) - slabs, sandstone())
  const { pose } = rubble
  const atlas = group.userData.calderaDust
  const cloud = cloudSheet(
    group,
    'Caldera · powder',
    software ? 84 : 152,
    new T.MeshBasicMaterial({
      map: atlas || fallback,
      transparent: true,
      vertexColors: true,
      depthWrite: false
    })
  )
  const tint = new T.Color()
  const trail = new T.Vector3()

  function plume(drill, time, compact, fade) {
    if (time <= 0) return
    const { p, c, d, eddies, power } = drill
    const billow = 1 - exp(-time * 2.2)
    const wash = 1 - exp(-time * 4.1)
    const flash = clamp(1 - time * 3.6) ** 2
    const alpha = clamp(time * 12) * clamp((4.5 - time) * 0.5) * fade
    // Coarse ejecta travel above a much slower front of airborne
    // sandstone flour. The first few wisps spread along the ground.
    for (let j = 0; j < (compact ? 14 : 30); j++) {
      const b = eddies[j]
      const low = j % 3 === 0
      const a = b.angle + time * b.twist * 0.52
      const reach = low ? wash * 5.3 : billow * 2.93
      const across = sin(a) * reach
      const along = cos(a) * reach * 1.42
      const dx = c * across + d * along
      const dz = d * across - c * along
      const lift =
        power * b.lift * (low ? 1.23 * wash : billow * (2.62 + 3.86 * sin(b.angle * 2) ** 2) + time * 0.57)
      const w = b.size * power * ((low ? 4.1 : 3.09) * wash + 0.98 * time + 0.7)
      const h = w * (low ? 0.6 : 1.25)
      const lit = clamp(0.33 + 0.12 * (sun.x * dx + sun.z * dz) + 0.054 * lift)
      const light = 0.061 + 0.46 * lit
      const density = alpha * (compact ? 0.66 : 0.43) * (low ? 1.0 : 0.75)
      cloud.puff(
        atlas ? j : null,
        p.x + dx + time * 1.82,
        p.y + lift + 0.38,
        p.z + dz - time * 0.82,
        w,
        h,
        a * 0.23 + time * b.twist * 0.19,
        light + flash * 1.9,
        light * (0.42 + 0.21 * lit) + flash * 0.58,
        light * (0.25 + 0.12 * lit),
        density
      )
    }
    if (flash > 0) {
      const size = (2.3 + time * 14) * power
      cloud.puff(atlas ? 2 : null, p.x, p.y + size * 0.81, p.z, size * 1.42, size, 0, 7.4, 2.6, 0.48, flash)
    }
  }
  return (kind, station, _side, age, camera, scale) => {
    cloud.mesh.visible = false
    rubble.reset()
    if (kind !== 'blast' || !camera) return
    const site = sites.get(station)
    if (!site || camera.position.distanceToSquared(site.center) > 270 ** 2) return
    const compact = software || scale < 0.8
    const fade = clamp((5 - age) * 2.7)
    cloud.begin(camera)
    for (let i = site.row.length - 1; i >= 0; i--) {
      const drill = site.row[i]
      plume(drill, age - drill.start, compact, fade)
    }
    for (let i = 0; i < count(compact); i++) {
      const { origin, hit, rest, start, flight, bounce, r, h, w, yaw, spin, color } = site.pieces[i]
      const t = age - start
      if (t <= 0) continue
      const impact = t - flight
      if (impact < 0) arc(pose.position, origin, hit, t, flight)
      else arc(pose.position, hit, rest, min(impact, bounce), bounce)
      const tilt = spin * (min(impact, 0) + 0.41 * min(0, max(0, impact) - bounce))
      pose.rotation.set(tilt * 0.69, yaw + tilt * 0.31, tilt, 'YXZ')
      pose.scale.set(w, h, r).multiplyScalar(clamp(t * 13) * fade)
      rubble.add(i < slabs, tint.copy(color).multiplyScalar(1 + 2.8 * clamp(1 - t * 4.3)))
      // Dust stripped from the four leading plates stays on their
      // earlier paths and thins out before the apex of each throw.
      if (i < site.row.length && t < flight * 0.54) {
        for (let j = 1; j <= (compact ? 2 : 3); j++) {
          const lag = 0.12 * j
          if (t < lag) continue
          arc(trail, origin, hit, t - lag, flight)
          const w = r * (0.49 + 1.56 * lag)
          const opacity = clamp(t * 5) * clamp((flight * 0.54 - t) * 1.6)
          cloud.puff(
            atlas ? i + j : null,
            trail.x,
            trail.y,
            trail.z,
            w,
            w * 1.67,
            yaw * 0.12 - 0.32,
            0.38,
            0.21,
            0.12,
            opacity * 0.47
          )
        }
      }
      if (i >= slabs || impact <= 0 || impact > 1.35) continue
      const k = 1 - exp(-5 * impact)
      const size = (0.5 + 2.2 * k) * r
      cloud.puff(
        atlas ? i : null,
        hit.x + impact,
        hit.y + size * 0.28,
        hit.z,
        size,
        size * 0.64,
        yaw,
        0.4,
        0.2,
        0.095,
        k * clamp((1.35 - impact) * 1.7) * 0.7 * fade
      )
    }
    rubble.finish()
    cloud.finish()
  }
}
