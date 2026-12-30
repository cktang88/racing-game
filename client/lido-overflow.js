import * as T from 'three'
import { HALF_WIDTH } from '../shared/track.js'
import { LOOSE } from '../shared/surfaces.js'
import { clamp, mix } from './lido-batch.js'
import { copingHeight } from './lido-marina.js'
import { uploadPrefix } from './wet-buffer.js'

const { abs, cos, sin, max, min } = Math
const { smoothstep } = T.MathUtils
// Horizontal distances from the outer face of the storm wall. A burst
// crosses the promenade, splits at the stone coping, then runs out over
// just the outer lane. Keep the mud at the foot of the aqueduct visible.
const kerb = 16.3 - HALF_WIDTH
const arc = [0.16, 0.72, 1.94, 3.6, 5.18, 6.24, kerb - 0.34, kerb - 0.19, kerb + 0.07]
const film = [0.06, 0.21, 0.43, 0.62, 0.78, 0.88, 0.96, 1.04]
const stride = arc.length + film.length

function jet(col, station, track) {
  const { z, height, noise } = col
  const head = smoothstep(height, 1.4, 8.6)
  const speed = 9.2 + 3.4 * head + 0.62 * cos(z * 1.18)
  const time = (kerb - 0.54) / speed
  const lift = 2.45 + 0.5 * head + 0.29 * noise[2]
  const wet = smoothstep(height, 0.93, 3.9)
  // Round the runout around the loose patch instead of suddenly
  // cutting the wave off at a straight line across the lane.
  let limit = 5.18
  for (const patch of track.dirt) {
    const gap = abs(track.gap(station + z - patch.s)) - LOOSE.span
    if (gap > 4) continue
    const free = HALF_WIDTH - col.side * patch.x - LOOSE.half
    const tongue = max(0, free - 0.35 + 0.19 * sin(1.46 * z))
    limit = min(limit, mix(tongue, 5.18, smoothstep(gap, 0.51, 4)))
  }
  return {
    speed,
    lift,
    time,
    // Delay until the rising front has reached the cap at this station.
    launch: col.start + col.apex * (1 - Math.sqrt(max(0, 1 - 1.6 / max(height, 1.6)))),
    wet: col.wall ? wet : 0,
    reach: min(limit, 0.85 + 3.56 * head + 0.62 * sin(0.79 * z) + 0.22 * noise[5])
  }
}

const advanceAt = impact => 1 - (1 - clamp(impact / 0.98)) ** 3
const releaseAt = impact => smoothstep(impact, 0.78, 2.67)
const runAt = (advance, reach, release) => advance * reach * (1 - 0.8 * release)
const wetAt = (jet, age, distance) => {
  const impact = age - jet.launch - jet.time
  if (!jet.wet || impact <= 0) return 0
  const release = releaseAt(impact)
  const extent = runAt(advanceAt(impact), jet.reach, release)
  const level = jet.wet * clamp((5 - age) * 1.6) * smoothstep(impact, 0, 0.074)
  return level * (1 - 0.81 * release) * smoothstep(0.98 * extent - distance, -0.04, 0.48)
}

export function railWater(group, track, steps, sites, map, normalMap) {
  for (const [station, { line }] of sites) for (const col of line) col.jet = jet(col, station, track)
  const geo = new T.BufferGeometry()
  const count = (steps + 1) * stride
  function stream(name, n) {
    const a = new T.BufferAttribute(new Float32Array(count * n), n).setUsage(T.StreamDrawUsage)
    geo.setAttribute(name, a)
    return a
  }
  const pos = stream('position', 3),
    norm = stream('normal', 3),
    rgb = stream('color', 4),
    uv = stream('uv', 2)
  const upload = uploadPrefix(pos, norm, rgb, uv)
  const index = []
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < stride - 1; j++) {
      const a = i * stride + j
      index.push(a, a + stride, a + 1, a + stride, a + stride + 1, a + 1)
    }
  }
  geo.setIndex(index)
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new T.Vector2(0.83, 0.62),
      roughnessMap: map,
      roughness: 0.49,
      envMapIntensity: 1.13,
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false
    })
  )
  mesh.name = 'Lido · breaking over the rail'
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = 2
  group.add(mesh)

  function draw(line, age, lod) {
    let n = 0,
      visible = false
    for (let i = steps; i >= 0; i -= lod) {
      const { p, z, s, c, side, noise, jet } = line[i]
      const { speed, lift, time, launch, wet, reach } = jet
      const t = age - launch
      const impact = t - time
      const cut = clamp((5 - age) * 1.6)
      const flicker = sin(1.83 * z + 6.3 * t)
      const force = wet * cut
      visible ||= force > 0 && t > 0
      // Follow successive parcels of the jet. Its leading edge moves
      // inland at launch speed and its tail detaches from the coping.
      for (let j = 0; j < arc.length; j++) {
        const x = arc[j]
        const flight = (x - 0.16) / speed
        const emission = t - flight
        const breakup = smoothstep(emission, 0.37, 1.03)
        const threads = sin(1.83 * z + 6.3 * emission)
        const front = smoothstep(emission, 0, 0.095) * (1 - smoothstep(emission, 0.52, 1.35))
        const parcel = flight * (lift + 0.44 * threads - 4.905 * flight)
        // At the parapet the falling sheet crumples and drops onto the kerb.
        const rail = smoothstep(x, kerb - 0.49, kerb + 0.11)
        const y = mix(copingHeight + 0.082 + parcel - breakup * flight, 0.17, rail)
        const glow = 0.84 + 0.26 * threads + 0.17 * noise[j] + rail * 0.41
        const lace = clamp(0.74 + 0.43 * flicker + noise[6] * 0.45 - breakup * 0.43)
        pos.setXYZ(n, p.x - side * c * x, p.y + max(0.12, y), p.z - side * s * x)
        const tilt = (lift - 9.81 * flight - breakup) / speed - 2.9 * rail
        norm.setXYZ(n, side * c * tilt - p.pitch * s, 1, side * s * tilt + p.pitch * c)
        rgb.setXYZW(n, glow, glow + 0.37, glow + 0.51, force * front * lace)
        uv.setXY(n, 0.39 * z + noise[j] * 0.065, 0.26 * x - 1.81 * t + 0.04 * threads)
        n++
      }
      // The leading bore flattens, leaves a reflective film behind and
      // finally pulls back. Advance is fastest just after impact.
      const advance = advanceAt(impact)
      const release = releaseAt(impact)
      const reachNow = runAt(advance, reach, release)
      const flow = force * smoothstep(impact, 0, 0.074)
      for (let j = 0; j < film.length; j++) {
        const f = film[j]
        const ripple = sin(3.62 * z + 15 * f - 9.3 * impact + noise[j + 2])
        const run = reachNow * f
        const x = kerb + 0.06 + run
        const edge = max(0, 1 - abs(f - 0.83 - 0.06 * noise[1]) * 4.7)
        const froth = ((0.79 + 0.36 * flicker) * edge + 0.68 * (1 - f) ** 3) * (1 - release)
        const height = 0.073 + 0.026 * ripple + froth * (0.067 + 0.18 * (1 - advance))
        const shine = (0.14 + 0.09 * ripple) * (1 - 0.8 * release)
        const white = froth * (0.88 + 0.43 * noise[j] + 0.48 * ripple)
        const alpha = flow * clamp((1.03 - f) * 9.8) * clamp(0.64 + froth + 0.18 * noise[j])
        pos.setXYZ(n, p.x - side * c * x, p.y + height, p.z - side * s * x)
        const tilt = 0.076 * ripple + (edge ? 0.25 * froth * (f > 0.83 ? -1 : 1) : 0)
        norm.setXYZ(n, side * c * tilt - p.pitch * s, 1, side * s * tilt + p.pitch * c)
        rgb.setXYZW(n, 0.38 * shine + white, 0.85 * shine + 1.08 * white, 1.16 * shine + 1.09 * white, alpha)
        uv.setXY(n, 0.17 * z + 0.071 * ripple, 0.32 * run - 0.24 * reachNow + 0.16 * t)
        n++
      }
    }
    mesh.visible = visible
    geo.setDrawRange(0, index.length / lod)
    if (visible) upload(n)
  }
  // Query the same two columns under each tyre at the moment the droplet
  // left it. A wake can survive the wheel leaving the water or a camera seek.
  function contact(line, z, x, age, lod) {
    const f = ((z / 48 + 0.5) * steps) / lod
    if (f < 0 || f >= steps / lod) return 0
    const i = Math.floor(f)
    const a = line[i * lod],
      b = line[(i + 1) * lod]
    const distance = HALF_WIDTH - a.side * x
    return mix(wetAt(a.jet, age, distance), wetAt(b.jet, age, distance), f - i)
  }
  return { mesh, draw, contact }
}
