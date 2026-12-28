import { coolingBank } from './caldera-quench.js'
import { cuttingHead } from './caldera-reclaimer.js'
import * as T from 'three'
import { randomSource } from './caldera-materials.js'

const { sin, cos, min, max } = Math
const alpha = x => min(1, max(0, x))
const capacity = 288

// A continuous wind blows west to east. Use a few layers at different
// depths for parallax. Keep the racing line and the split signs visible.
// The same atlas supplies exhaust, shoulder grit and the dust devil.
export function basinAir(group, track, frame, ground, material) {
  const sources = []
  const bucket = cuttingHead(frame)
  const random = randomSource(91214)
  const mill = frame(track.sample(390, -37), -0.55)
  const high = mill(18, 38.4, 4),
    low = mill(22, 30.4, 4)
  const wash = track.sample(758, -36)
  const toe = ground(wash.x, wash.z)
  const rail = frame(track.sample(953))
  const west = rail(-40, 18.7, -1.9),
    east = rail(39, 18.7, -1.9)
  for (const [s, x] of [
    [36, -15],
    [90, 19],
    [165, -20],
    [215, -13],
    [269, -24],
    [436, -15],
    [484, 18],
    [522, -14],
    [670, 21],
    [778, -18],
    [861, -22],
    [900, 16],
    [979, -16],
    [1026, 22],
    [1262, -20],
    [1388, 16],
    [1440, -17],
    [1518, -21],
    [1582, 22],
    [1663, -20],
    [1716, 17],
    [2195, -18],
    [2274, 16],
    [2405, -17],
    [2802, 26]
  ]) {
    const p = track.sample(s, x)
    sources.push({ x: p.x, y: ground(p.x, p.z), z: p.z, phase: random(), size: random() * 0.42 + 0.81 })
  }
  const geometry = new T.BufferGeometry()
  const dynamic = (name, size) => {
    const attr = new T.BufferAttribute(new Float32Array(capacity * 4 * size), size)
    attr.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, attr)
    return attr
  }
  const positions = dynamic('position', 3),
    colors = dynamic('color', 4)
  const uv = dynamic('uv', 2),
    indices = new Uint16Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const k = 4 * i
    indices.set([k, k + 1, k + 2, k, k + 2, k + 3], i * 6)
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  geometry.setDrawRange(0, 0)
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Caldera · wind'
  mesh.frustumCulled = false
  group.add(mesh)
  let cursor, eye, rightX, rightY, rightZ, upX, upY, upZ
  function distance(x, z) {
    const dx = x - eye.x,
      dz = z - eye.z
    return dx * dx + dz * dz
  }
  function puff(variant, x, y, z, width, height, roll, r, g, b, a) {
    if (cursor === capacity || a <= 0.002) return
    const dx = eye.x - x,
      dy = eye.y - y,
      dz = eye.z - z
    const range = dx * dx + dy * dy + dz * dz
    const fade = a * alpha((range - 22) * 0.004)
    if (fade < 0.001) return
    const c = cos(roll),
      s = sin(roll)
    const ux = width * (rightX * c + upX * s),
      uy = width * (rightY * c + upY * s),
      uz = width * (rightZ * c + upZ * s)
    const vx = height * (upX * c - rightX * s),
      vy = height * (upY * c - rightY * s),
      vz = height * (upZ * c - rightZ * s)
    const k = cursor++ * 4
    // A puff keeps its shape when another source enters or leaves range.
    const u = (variant % 2) * 0.5,
      v = ((variant >> 1) % 2) * 0.5
    uv.setXY(k, u, v)
    uv.setXY(k + 1, u + 0.5, v)
    uv.setXY(k + 2, u + 0.5, v + 0.5)
    uv.setXY(k + 3, u, v + 0.5)
    positions.setXYZ(k, x - ux - vx, y - uy - vy, z - uz - vz)
    positions.setXYZ(k + 1, x + ux - vx, y + uy - vy, z + uz - vz)
    positions.setXYZ(k + 2, x + ux + vx, y + uy + vy, z + uz + vz)
    positions.setXYZ(k + 3, x - ux + vx, y - uy + vy, z - uz + vz)
    for (let i = k; i < k + 4; i++) colors.setXYZW(i, r, g, b, fade)
  }
  function stack(source, scale, t) {
    const opacity = alpha(1.42 - distance(source[0], source[2]) / 89000)
    if (!opacity) return
    for (let i = 0; i < 17; i++) {
      const age = (i / 17 + t * 0.092) % 1
      const d = scale * (1.4 + age * 12)
      const a = opacity * (1 - age) ** 1.83 * alpha(age * 15)
      const x = source[0] + age * age * 43 + 2.7 * age * sin(t * 0.59 + i * 1.7)
      const z = source[2] + age * (7 + sin(i + t * 0.63) * 3.1)
      puff(
        i,
        x,
        source[1] + scale * age * (38 - 13 * age),
        z,
        d,
        d * 0.96,
        2.9 * i + 0.17 * t,
        0.72,
        0.61,
        0.58,
        0.41 * a
      )
    }
  }
  function dustDevil(time, light) {
    const strength = alpha(1.56 - distance(wash.x, wash.z) / 83500)
    if (!strength) return
    const x = wash.x + sin(time * 0.24) * 3,
      z = wash.z - 3.5 * cos(time * 0.16)
    const count = light ? 24 : 40
    for (let j = 0; j < count; j++) {
      const t = (j / count + 0.069 * time) % 1
      const phase = j * 2.39996 + time * (2.35 - 0.81 * t)
      const radius = 3.4 + 8.4 * t * t + 4.8 * alpha(1 - t * 9)
      const bend = t * (7.6 * sin(5.1 * t + time * 0.51) + 16 * t)
      const u = x + 0.47 * radius * cos(phase) + bend
      const v = z + 0.57 * radius * sin(phase) + t * 2
      const d = radius * (0.77 + 0.19 * cos(3.7 * j))
      const density = alpha((1 - t) * 3.1) * alpha(t * 24)
      const lit = 0.63 + 0.26 * cos(phase - 2.36)
      puff(
        j,
        u,
        toe + t * 70,
        v,
        d * 1.39,
        d * 1.22,
        phase * 0.31,
        lit,
        lit * 0.59,
        lit * 0.32,
        density * 0.41 * strength
      )
    }
  }
  function railDust(p, t) {
    const intensity = alpha(1.2 - distance(p[0], p[2]) / 24000)
    if (!intensity) return
    for (let i = 0; i < 6; i++) {
      const a = (i / 6 + t * 0.36) % 1
      puff(
        i,
        p[0] + a * 3,
        p[1] + a * 2.3,
        p[2] + a * 2.6,
        1.4 + 2 * a,
        1.15 + a * 1.9,
        0.4 * t + i,
        0.58,
        0.39,
        0.27,
        0.24 * intensity * sin(a * 3.14159)
      )
    }
  }
  // A plume of white dust marks the active cutting face on the stockpile.
  // The cutter rotates around its centre. The contact patch stays fixed.
  function saltDust(t) {
    const power = alpha(1.26 - distance(bucket[0], bucket[2]) / 28000)
    if (!power) return
    for (let i = 0; i < 12; i++) {
      const age = (i / 12 + t * 0.34) % 1
      const size = 2.4 + 4.3 * age
      puff(
        i,
        bucket[0] + 4.9 + age * 9,
        bucket[1] - 4.45 + 8 * age,
        bucket[2] + 1.62 + sin(i + t) * 1.7,
        size,
        size * 0.86,
        i - t * 0.47,
        0.94,
        0.88,
        0.75,
        0.57 * power * (1 - age) * alpha(age * 12)
      )
    }
  }
  // Geysers sustain a low column between eruptions. The jet retains its
  // launch velocity until it atomises. Steam then drifts with the wind.
  const vents = [
    [-32, 273, 5.2, 18],
    [-60, 317, 7.1, 33],
    [-111, 355, 6.24, 11],
    [-73, 221, 7.71, 9],
    [-101, 249, 8.26, 25],
    [-142, 281, 9.5, 12],
    [-355, 148, 44.02, 14],
    [-368, 107, 47.4, 27],
    [-381, 96, 55, 13]
  ]
  const fumaroles = [
    [-194, 61, 251, 27],
    [-189, 9, 284, 34],
    [-242, 76, 125, 43],
    [-248, 30, 164, 26],
    [-207, 30, 134, 14],
    [-362, 39, 68, 29],
    [-411, 98, 27, 44],
    [-143, 12, 216, 16],
    [-200, 30, 92, 18],
    [-284, 30, 122, 11]
  ]
  function steam(t, light) {
    // Steam hugs the flues before picking up the easterly wind.
    const plumes = light ? 6 : 10
    for (let n = 0; n < coolingBank.length; n++) {
      const [x, z, y, , r] = coolingBank[n]
      const visibility = alpha(1.25 - distance(x, z) / 147000)
      if (!visibility) continue
      for (let i = 0; i < plumes; i++) {
        const phase = i * 3.8 + n * 1.27
        const age = (i / plumes + n * 0.27 + t * 0.123) % 1
        const drift = age * age * 32
        const d = r * (0.94 + 0.68 * age)
        const u = x + drift + sin(phase + t * 0.7) * 4.4
        const v = z + cos(phase - t * 0.31) * 4
        const a = visibility * alpha(age * 14) * (1 - age ** 1.37) * 0.55
        puff(i, u, y + age * 38, v, d, d * 1.03, 0.26 * t + phase, 1.09, 1.13, 1.17, a)
      }
    }
    const count = light ? 8 : 13
    for (let n = 0; n < vents.length; n++) {
      const [x, z, y, r] = vents[n]
      const visibility = alpha(1.4 - distance(x, z) / 37500)
      if (!visibility) continue
      const rate = 0.97 + 0.12 * cos(18 * n)
      for (let i = 0; i < count; i++) {
        const phase = 5.41 * n + i * 1.68
        const age = (i / count + 0.389 * t + n * 0.393) % 1
        const moment = t - age / 0.389
        const jet = 0.25 + 0.77 * alpha(0.27 + 1.59 * sin(moment * rate + n * 2.91))
        const rise = r * jet * (2 * age - age * age)
        const scale = 0.94 + r * 0.275 * age
        const x0 = x + age * age * 7.4 + age * 1.37 * cos(phase + t * 0.68)
        const z0 = z + age * (0.85 + 2.1 * sin(phase - 0.56 * t))
        const cover = visibility * min(1, age * 21) * (1 - age * age)
        puff(
          i,
          x0,
          y + rise,
          z0,
          scale,
          scale * (1 + 1.9 * jet * (1 - age)),
          0.1 * phase * age,
          1.26,
          1.28,
          1.25,
          cover * 0.74
        )
      }
    }
    const layers = light ? 6 : 10
    for (let n = 0; n < fumaroles.length; n++) {
      const [x, y, z, r] = fumaroles[n]
      const visibility = alpha(1.39 - distance(x, z) / (r > 35 ? 120000 : 55000))
      if (!visibility) continue
      for (let i = 0; i < layers; i++) {
        const age = (i / layers + 0.147 * t + n * 0.29) % 1
        const size = (0.19 + 0.29 * age) * r
        const heat = (1 - age) ** 3
        const power = 0.71 * visibility * alpha(age * 17) * (1 - age ** 1.74)
        const a = 3.73 * n + i * 3.23
        const u = x + size * age * (1.57 + 0.52 * sin(0.39 * t + a))
        const v = z + size * (0.15 * age + 0.29 * cos(0.59 * t + a))
        puff(
          i,
          u,
          y + age * r,
          v,
          size,
          size * 0.91,
          0.24 * t + a,
          2.9 * heat + 0.62,
          0.49 * heat + 0.49,
          0.42,
          power
        )
      }
    }
  }
  return function animate(t, camera, scale = 1) {
    if (!camera) {
      mesh.visible = false
      return
    }
    eye = camera.position
    const e = camera.matrixWorld.elements
    rightX = e[0]
    rightY = e[1]
    rightZ = e[2]
    upX = e[4]
    upY = e[5]
    upZ = e[6]
    cursor = 0
    const light = scale < 0.8
    dustDevil(t, light)
    stack(high, 1, t)
    stack(low, 0.83, t + 3)
    saltDust(t)
    steam(t, light)
    railDust(west, t)
    railDust(east, t + 0.88)
    for (const emitter of sources) {
      const d = distance(emitter.x, emitter.z)
      const amount = alpha(1.37 - d / (light ? 6800 : 13000))
      if (!amount) continue
      const count = light ? 3 : 5
      for (let i = 0; i < count; i++) {
        const age = (i / count + emitter.phase + t * 0.154) % 1
        const x = emitter.x + (age - 0.5) * 11
        const z = emitter.z + (age - 0.5) * 4.73
        const h = emitter.size * (1.12 + 1.58 * age)
        const a = amount * 0.149 * sin(age * 3.14159)
        puff(i, x, emitter.y + 0.61 + h * 0.41, z, h * 3.5, h, 0.11 * sin(i + t), 0.96, 0.52, 0.21, a)
      }
    }
    mesh.visible = cursor > 0
    geometry.setDrawRange(0, cursor * 6)
    if (cursor) {
      positions.needsUpdate = true
      colors.needsUpdate = true
      uv.needsUpdate = true
    }
  }
}
