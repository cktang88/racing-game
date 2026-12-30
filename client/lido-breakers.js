import * as T from 'three'
import { finishBuild } from './build-steps.js'
import { cues } from './course-cues.js'
import { randomSource, clamp, mix } from './lido-batch.js'
import { copingHeight, stormBays } from './lido-marina.js'
import { scoopWater } from './lido-scoop-water.js'
import { railWater } from './lido-overflow.js'
import { rearRubber } from './impact-skids.js'
import { uploadPrefix } from './wet-buffer.js'
import { LIDO_SUN } from './daylight.js'

const { sin, cos, min, max, exp } = Math
const sun = new T.Vector3(...LIDO_SUN).normalize()
const bump = x => max(0, 1 - x * x) ** 2

// Cross-section from open water over the lip and back into its shadow.
// Offshore distance, fraction of height, turn, transmitted light and froth.
const section = [
  [10, 0, 0, 0.03, 0],
  [7.1, 0.32, 0, 0.08, 0.04],
  [5.1, 0.65, 0.08, 0.23, 0.07],
  [3.5, 0.88, 0.24, 0.43, 0.12],
  [2.6, 0.99, 0.52, 0.91, 0.25],
  [1.7, 1, 0.82, 1, 0.62],
  [0.9, 0.97, 0.99, 1, 0.9],
  [0.7, 0.9, 1, 0.74, 0.98],
  [0.9, 0.83, 0.96, 0.83, 0.65],
  [1.3, 0.84, 0.8, 0.87, 0.27],
  [1.5, 0.8, 0.59, 0.59, 0.06],
  [1.7, 0.68, 0.33, 0.36, 0],
  [1.9, 0.56, 0.12, 0.22, 0],
  [1.75, 0.41, 0, 0.09, 0],
  [1.3, 0.24, 0, 0.05, 0.05],
  [0.8, 0.1, 0, 0.11, 0.17],
  [0.05, 0, 0, 0.22, 0.53]
]
// Follow the return on the coping, then run down the stone and out on
// the paving. The horizontal spread and thickness pulse independently.
const wash = [
  [0.04, copingHeight, 0, 0.28],
  [0.59, copingHeight, 0, 0.21],
  [0.67, 0.91, 0.03, 0.26],
  [0.69, 0.12, 0.09, 0.32],
  [0.76, -0.26, 0.28, 0.48],
  [0.79, -0.26, 0.63, 0.26],
  [0.81, -0.28, 1, 0]
]
const rows = section.length + wash.length

// Tileable turbulent streaks. Slide the fine detail along the curved face
// while its broad lighting and bubbles follow the changing cross-section.
const size = 128
let pixels
function* streaks() {
  const rng = randomSource(775)
  const value = new Float32Array(size * size)
  for (let n = 8; n <= size; n *= 2) {
    const grid = new Float32Array(n * n)
    for (let i = 0; i < grid.length; i++) grid[i] = rng()
    const step = n / size
    let i = 0
    for (let y = 0; y < n; y += step) {
      if (i % 4096 === 0) yield
      const r = Math.floor(y) * n,
        s = (r + n) % grid.length
      const v = y - Math.floor(y)
      for (let x = 0; x < n; x += step) {
        const a = Math.floor(x),
          b = (a + 1) % n
        value[i++] += mix(mix(grid[r + a], grid[r + b], x - a), mix(grid[s + a], grid[s + b], x - a), v)
      }
    }
  }
  const data = new Uint8Array(value.length * 4)
  const spray = new Uint8Array(value.length * 4).fill(255)
  const froth = new Uint8Array(value.length * 4)
  const normal = new Uint8Array(value.length * 4)
  for (let i = 0; i < value.length; i++) {
    if (i % 1024 === 0) yield
    const v = value[i]
    const x = (2 * (i % size)) / size - 1
    const y = (2 * Math.floor(i / size)) / size - 1
    // The spray spreads as it travels. Stretch a second octave along
    // each trajectory so that beads run out in uneven narrow streaks.
    const stream = (x + 0.064 * sin(4 * y + 1.7 * x)) / (0.84 + 0.26 * y)
    const row = Math.floor((0.5 + 0.14 * y) * size) * size
    const strand = value[row + (Math.floor(stream * size) & (size - 1))]
    const rim = max(0, 1 - x * x - y * y)
    const filament = max(0, 0.53 * v + 0.47 * strand - 1.86) ** 1.65
    const plume = max(0, 1 - 1.74 * stream * stream - y * y)
    spray[4 * i + 3] = 255 * clamp(rim * rng() ** 10 + 1.64 * plume * filament)
    const ridge = bump((v - 2.5) * 5.7)
    const light = 255 * clamp(0.12 + v * v * 0.09 + 0.37 * ridge)
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = light
    data[4 * i + 3] = 255 * clamp(0.74 + 0.14 * v)
    // Narrow foam strands ride broad, darker pools. Both projections
    // sample the same turbulent height so the white rim catches the sun.
    const ring = bump((v - 2.31) * 6.5)
    const foam = clamp(0.78 * ring + (v - 2.22) * 1.45)
    const f = 4 * i
    froth[f] = froth[f + 1] = froth[f + 2] = 255 * (0.073 + foam * 0.927)
    froth[f + 3] = 255 * clamp(0.16 + foam * 1.32 + (v - 2.1) * 0.38)
    const width = size - 1,
      mask = value.length - 1
    const dx = value[(i & ~width) + ((i - 1) & width)] - value[(i & ~width) + ((i + 1) & width)]
    const dz = value[(i - size) & mask] - value[(i + size) & mask]
    normal[f] = 255 * clamp(0.5 + dx * 0.22)
    normal[f + 1] = 255 * clamp(0.5 + dz * 0.29)
    normal[f + 2] = normal[f + 3] = 255
  }
  return { data, spray, froth, normal }
}

function* ripples() {
  // Retain only the pixel arrays on replay. Each stage owns and
  // disposes its own GPU textures.
  pixels ??= yield* streaks()
  function texture(pixels) {
    const map = new T.DataTexture(pixels, size, size)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.generateMipmaps = true
    map.magFilter = T.LinearFilter
    map.minFilter = T.LinearMipmapLinearFilter
    map.needsUpdate = true
    return map
  }
  return {
    water: texture(pixels.data),
    mist: texture(pixels.spray),
    foam: texture(pixels.froth),
    normal: texture(pixels.normal)
  }
}

function crest(col, t) {
  const u = t / col.apex
  return col.height * max(0, u * (2 - u))
}
function turn(col, t, height) {
  return min(6.1, col.reach * height * clamp(t * 1.04))
}

// Both promenades end 16.3 m seaward of the racing line. A long comb
// travels along the market. The return splits on either side of the pier.
function shoreline(track, station, side, steps) {
  const market = station < 1000
  const rng = randomSource(station)
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const z = (i / steps - 0.5) * 48
    const p = track.sample(station + z, side * 16.3)
    const c = cos(p.heading),
      s = sin(p.heading)
    const light = -(sun.x * c + sun.z * s) * side
    const strength = market
      ? 8.9 * bump((z + 4.8) / 14) + 6.2 * bump((z - 9) / 12) + 1.4 * bump((z + 9) / 3.1)
      : 11.3 * bump((z + 9) / 10) + 9.2 * bump((z - 14) / 9) + 4.7 * bump((z + 15.7) / 5.2)
    const far = !market && z > 2
    const start = market ? 0.03 + (z + 24) * 0.014 : far ? 0.31 + 0.014 * (z - 4) : 0.13 + 0.016 * (z + 24)
    return {
      p,
      c,
      s,
      side,
      z,
      light,
      wall: stormBays.some(([a, b]) => station + z >= a && station + z <= b),
      height: strength * (1 + 0.045 * sin(z * 0.91) + 0.024 * (rng() - 0.5)),
      apex: market ? 0.92 : far ? 1.31 : 1.02,
      reach: market ? 0.7 : far ? 0.75 : 0.57,
      start: start + 0.076 * sin(z * 0.61),
      noise: Float32Array.from({ length: section.length }, () => rng() * 2 - 1)
    }
  })
  return { p: track.sample(station), line }
}

function swell(group, steps, water) {
  const geo = new T.BufferGeometry()
  const size = (steps + 1) * rows
  function buffer(name, width) {
    const a = new T.BufferAttribute(new Float32Array(size * width), width).setUsage(T.StreamDrawUsage)
    geo.setAttribute(name, a)
    return a
  }
  const pos = buffer('position', 3),
    color = buffer('color', 4),
    uv = buffer('uv', 2)
  const upload = uploadPrefix(pos, color, uv)
  const index = []
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j
      index.push(a, a + 1, a + rows, a + rows, a + 1, a + rows + 1)
    }
  }
  geo.setIndex(index)
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      map: water,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true
    })
  )
  mesh.name = 'Lido · breaker and wash'
  mesh.frustumCulled = mesh.visible = false
  // Draw after distant additive pickup rings seen through the market bend.
  mesh.renderOrder = 1
  group.add(mesh)

  function draw(line, age, stride) {
    let n = 0
    for (let i = steps; i >= 0; i -= stride) {
      const col = line[i]
      const { p, c, s, side, z, light, noise } = col
      const t = age - col.start
      const h = crest(col, t)
      const curl = turn(col, t, h)
      const rake = sin(z * 1.12 - age * 5.2)
      // The top peels into separate fingers while smaller cross waves
      // alternately lift and shadow the exposed back of the swell.
      const cross = cos(0.72 * z + 2.46 * t + 0.54 * sin(z * 0.39))
      const spill = clamp(2 * t - 0.77) * bump(cross) * (0.87 + 0.13 * noise[5])
      const cover = clamp(h * 1.4)
      const broken = clamp((t - 1.17) * 1.4)
      const run = col.wall ? clamp(1.5 * t - 0.58) * clamp(5 - age) * clamp(col.height * 0.24) : 0
      for (let j = 0; j < section.length; j++) {
        const [off, v, lip, tone, foam] = section[j]
        const wave = 0.36 * sin(z * 1.9 - j * 0.64 + t * 7) + rake * 0.23 + 0.41 * noise[j]
        const back = j < 5 ? bump((j - 2) / 3) : 0
        const tear = wave * (0.18 + foam * 0.93 + back * 0.59)
        // Only broad undulations displace the main water mass. Foam
        // follows finer turbulence without folding triangles at the lip.
        const roll = (0.37 * rake + 0.51 * cos(z * 0.58 - j * 0.67 + t * 4.3) + 0.12 * tear) * v
        const drop = lip * (broken * curl * 0.53 + h * foam * spill * 0.15)
        const x = side * (off - lip * curl + cover * (roll * 0.64 + 1.38 * back * cross))
        const y = j === 0 ? -p.y : -0.26 + h * (v + 0.069 * roll - 0.05 * back * cross) - drop
        pos.setXYZ(n, p.x + c * x, p.y + y, p.z + s * x)
        const sunlit = 0.43 + light * 0.19 + wave * 0.31
        const scatter = tone * (sunlit + 0.57 * max(0, -light))
        const white = (max(0, foam + tear * 0.51) ** 1.6 + 0.48 * broken * v) * (0.84 + sunlit + 0.29 * wave)
        const glint = max(0, wave) ** 7 * 1.9
        color.setXYZW(
          n,
          0.008 + 0.057 * scatter + white + glint,
          0.046 + 0.83 * scatter + white + glint,
          0.084 + 0.93 * scatter + white + glint,
          cover * (1 - 0.29 * lip - 0.18 * max(0, tear))
        )
        uv.setXY(n, z * 0.21 + 0.05 * wave, j * 0.145 + t * 0.38 + 0.04 * wave + rake * 0.047)
        n++
      }
      // Broken tongues crawl over the paving and drain back to the edge.
      const drain = clamp((t - 1.72) * 0.68)
      const lace = clamp(0.42 + 0.46 * cross + 0.44 * noise[2])
      const span = run * (2.46 + 0.93 * sin(z * 0.68 - t) + 0.55 * rake)
      for (let j = 0; j < wash.length; j++) {
        const [inset, y, spread, depth] = wash[j]
        const fleck = noise[j + 7]
        const white = 0.74 + 0.42 * fleck + 0.29 * cos(4 * t + j + z)
        const x = -side * (inset + span * spread)
        const gaps = drain * (0.48 - spread * 0.39)
        const opacity = clamp(0.17 + 0.98 * lace + 0.42 * fleck - gaps) * clamp(3 * (1 - spread))
        const thickness = depth * run * (0.57 + 0.5 * fleck) * (1 - 0.78 * drain)
        pos.setXYZ(n, p.x + c * x, p.y + y + thickness, p.z + s * x)
        color.setXYZW(n, white, white + 0.34, white + 0.41, run * opacity)
        uv.setXY(n, z * 0.21 + 0.03 * fleck, 2.32 + t * 0.38 + j * 0.13)
        n++
      }
    }
    geo.setDrawRange(0, index.length / stride)
    upload(n)
    mesh.visible = true
  }
  return { mesh, draw }
}

export function lidoBreakers(group, track, software) {
  return finishBuild(lidoBreakerSteps(group, track, software))
}

export function* lidoBreakerSteps(group, track, software) {
  const steps = software ? 44 : 96
  const sites = new Map()
  for (const [kind, , station, side] of cues.lido) {
    if (kind === 'surf') sites.set(station, shoreline(track, station, side, steps))
  }
  const { water, mist, foam, normal } = yield* ripples()
  const body = swell(group, steps, water)
  const rng = randomSource(85923)
  const seeds = Array.from({ length: software ? 320 : 656 }, () => [rng(), rng(), rng(), rng(), rng()])
  const veilStride = software ? 2 : 3
  const veilCount = Math.ceil(seeds.length / veilStride)
  const bursts = software ? 117 : 246
  const perWheel = software ? 24 : 54
  const close = bursts + 2 * perWheel
  const pose = new T.Object3D(),
    tint = new T.Color()
  const up = new T.Vector3(0, 1, 0),
    velocity = new T.Vector3()
  function batch(name, geometry, material, count) {
    const m = new T.InstancedMesh(geometry, material, count)
    m.name = 'Lido · ' + name
    m.frustumCulled = m.visible = false
    m.setColorAt(0, tint)
    m.instanceMatrix.setUsage(T.StreamDrawUsage)
    m.instanceColor.setUsage(T.StreamDrawUsage)
    group.add(m)
    return { mesh: m, upload: uploadPrefix(m.instanceMatrix, m.instanceColor) }
  }
  const spray = batch(
    'spindrift',
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial(),
    seeds.length - veilCount + (close * 2) / 3
  )
  const veil = batch(
    'whitecaps',
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: mist,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    }),
    veilCount + close / 3
  )
  veil.mesh.renderOrder = 3
  const wash = railWater(group, track, steps, sites, foam, normal)
  const batches = [spray, veil]
  const look = new T.Vector3(),
    right = new T.Vector3(),
    screenUp = new T.Vector3(),
    toSite = new T.Vector3()
  function write(puff, light, paint = 0xe0f8ff) {
    const m = puff ? veil.mesh : spray.mesh
    pose.updateMatrix()
    m.setMatrixAt(m.count, pose.matrix)
    m.setColorAt(m.count++, tint.setHex(paint).multiplyScalar(light))
  }
  function splash(camera, puff, radius, light) {
    if (puff) {
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(Math.atan2(-velocity.dot(right), velocity.dot(screenUp)))
      pose.scale.set(0.75 * radius, 1.37 * radius, 1)
    } else {
      const len = radius * (1.6 + 0.49 * velocity.length())
      pose.quaternion.setFromUnitVectors(up, velocity.normalize())
      pose.scale.set(radius, len, radius)
    }
    write(puff, light)
  }
  // When a parcel hits the rail it breaks into a fan of droplets.
  // Small droplets lose horizontal speed to drag. Vertical velocity
  // reverses under gravity. Reuse the offshore spray and mist draws.
  function impacts(line, camera, age, stride) {
    if (age < 0.72 || age > 3.34) return
    for (let i = 0; i < bursts / stride; i++) {
      const [a, b, d, e, f] = seeds[i]
      const { p, s, c, side, jet } = line[Math.round(a * steps)]
      const t = age - jet.launch - jet.time - 0.89 * b
      if (t <= 0 || !jet.wet) continue
      const lift = (1.35 + 3.18 * d) * (1 - 0.53 * b)
      const h = 0.84 + t * (lift - 4.905 * t)
      if (h < 0.095) continue
      const vx = -side * (e < 0.19 ? -2.3 : 2.23 + 4.56 * e)
      const vz = (f - 0.42) * 4.3
      const drag = exp(-1.45 * t)
      const x = -side * 7.03 + (vx * (1 - drag)) / 1.45
      const z = vz * t
      const pulse = jet.wet * min(1, t * 17, h * 3) * (1 - 0.42 * b)
      pose.position.set(p.x + c * x + s * z, p.y + h + p.pitch * z, p.z + s * x - c * z)
      velocity.set(c * vx * drag + s * vz, lift - 9.81 * t, s * vx * drag - c * vz)
      const puff = i % 3 === 0
      splash(camera, puff, pulse * (puff ? 0.89 + 1.06 * d : 0.012 + 0.029 * f), 1 + 1.12 * e)
    }
  }
  // The local driver's rear contacts can catch the leading edge one at
  // a time, or miss it entirely. The wet area belongs to this pass only.
  function wake(me, line, station, camera, age, stride) {
    if (!me || me.air || me.lift > 0 || me.route || !(me.v >= 7) || me.chassis === 'hover') return
    const along = track.gap(me.s - station)
    if (along < -25 || along > 27 + 0.26 * me.v) return
    const axle = rearRubber(me.chassis)
    const yaw = me.yaw || 0,
      cy = cos(yaw),
      sy = sin(yaw)
    const speed = T.MathUtils.smoothstep(me.v, 7, 57)
    const drag = min(19, 0.41 * me.v)
    const slip = sin(yaw - Math.atan2(me.vx || 0, me.v))
    for (const wheel of axle.x) {
      const z = along - axle.z * cy - wheel * sy
      const x = me.x + wheel * cy - axle.z * sy
      const p = track.sample(station + z, x)
      const c = cos(p.heading + yaw),
        s = sin(p.heading + yaw)
      for (let i = 0; i < perWheel / stride; i++) {
        const [a, b, d, e, f] = seeds[i + (wheel > 0 ? perWheel : 0)]
        const puff = i % 3 === 0
        const side = Math.sign(wheel) || (i % 2 ? 1 : -1)
        const phase = (age * (3.6 + 0.89 * d) + a) % 1
        const t = 0.26 * phase
        const depth = wash.contact(line, z - t * me.v, x - t * (me.vx || 0), age - t, stride)
        if (!(depth > 0.044)) continue
        const load = depth * (0.29 + 0.71 * speed)
        const back = drag * (0.74 + 0.42 * b)
        const vx = side * (3.3 + 5.4 * e) * (0.49 + 0.51 * speed) + back * slip
        const vy = (2.4 + 3.3 * f) * (0.52 + 0.48 * speed) - back * p.pitch
        const dx = c * vx - s * back
        const dz = s * vx + c * back
        pose.position.set(p.x + t * dx, p.y + 0.114 + t * (vy - 4.905 * t), p.z + t * dz)
        velocity.set(dx, vy - 9.81 * t, dz)
        const pulse = load * min(1, phase * 14, (1 - phase) * 3.6)
        const radius = puff ? 0.45 + 0.96 * phase : 0.009 + 0.017 * d
        splash(camera, puff, pulse * radius, 1.24 + 1.17 * b)
      }
    }
  }
  const drop = scoopWater(seeds, pose, spray.mesh, veil.mesh, write)
  function present() {
    for (const { mesh, upload } of batches) {
      if (!mesh.count) continue
      mesh.visible = true
      upload(mesh.count)
    }
  }
  return (kind, station, side, age, camera, scale, me, ages) => {
    body.mesh.visible = false
    wash.mesh.visible = false
    for (const { mesh } of batches) {
      mesh.visible = false
      mesh.count = 0
    }
    const stride = !software && scale < 0.8 ? 2 : 1
    if (kind !== 'surf') {
      if (ages?.scoop != null) {
        drop(camera, ages.scoop, stride)
        present()
      }
      return
    }
    if (!camera || age <= 0 || age >= 5) return
    const site = sites.get(station)
    if (!site || camera.position.distanceToSquared(site.p) > 270 ** 2) return
    if (toSite.subVectors(site.p, camera.position).dot(camera.getWorldDirection(look)) < -40) return
    body.draw(site.line, age, stride)
    wash.draw(site.line, age, stride)
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    screenUp.setFromMatrixColumn(camera.matrixWorld, 1)
    veil.mesh.material.opacity = 0.55 * clamp((3 - age) * 0.76)
    for (let i = 0; i < seeds.length / stride; i++) {
      const [a, b, d, e, f] = seeds[i]
      const col = site.line[Math.round(a * steps)]
      if (col.height < 0.45) continue
      const { p, c, s, start } = col
      const puff = i % veilStride === 0
      // Each parcel leaves the moving crest once. Gravity turns the trail
      // down while drag limits its trip inland to the promenade.
      const launch = 0.145 + b * 1.5
      const t = age - start - launch
      if (t < 0) continue
      const h = crest(col, launch)
      const windward = d < 0.29
      const root = windward ? -2.8 + 5 * d : turn(col, launch, h) * (0.78 + 0.22 * d)
      const wind = windward ? -1.52 * e : (6.62 - root) * (0.39 + 0.59 * e)
      const lift = 9.7 * (1.17 - launch / col.apex) + 4.3 * f
      const y = h * (0.94 + 0.14 * e) + t * (lift - 4.905 * t)
      if (y < 0) continue
      const drag = exp(-t * 3.1)
      const x = side * (0.72 - root - wind * (1 - drag))
      const vz = (d - 0.36) * 6.1
      const z = (f - 0.5) * 1.5 + vz * t
      pose.position.set(p.x + c * x + s * z, p.y + y, p.z + s * x - c * z)
      const vx = -side * wind * 3.1 * drag
      velocity.set(c * vx + s * vz, lift - 9.81 * t, s * vx - c * vz)
      const fade = min(1, t * 8, y * 1.4)
      if (puff) {
        if (age >= 3 || t >= 2.3) continue
        // The fan pulls into thin curtains aligned with the falling drops.
        const fall = clamp(-velocity.y * 0.15)
        const slope = Math.atan2(velocity.dot(right), max(0, -velocity.y))
        const radius = min(1.42 + 2.53 * f, (6.7 + side * x) * 1.6) * fade * clamp(2.3 - t)
        pose.quaternion.copy(camera.quaternion)
        pose.rotateZ(mix((windward ? 0.61 : -0.78) + t * 0.97 + e * 0.75, slope, fall))
        pose.scale.set(radius * (0.79 - 0.58 * fall), radius * (1.07 + 0.32 * fall), 1)
      } else {
        const length = velocity.length()
        pose.quaternion.setFromUnitVectors(up, velocity.normalize())
        const r = (0.012 + 0.023 * e) * fade
        pose.scale.set(r, r * (1.11 + 0.64 * length), r)
      }
      write(puff, 0.95 + f * 1.17)
    }
    impacts(site.line, camera, age, stride)
    wake(me, site.line, station, camera, age, stride)
    present()
  }
}
