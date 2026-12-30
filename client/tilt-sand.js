import * as T from 'three'
import { randomSource } from './lido-batch.js'
import { chargeSpeed, stride, strikes } from './canter.js'
import { joustStrike } from './course-cues.js'

const { exp, min, max, sin, cos, abs, floor } = Math
const { smoothstep } = T.MathUtils

// One atlas cell for soft occlusion on the sand, another for airborne
// powder. Break up the rising edge with small wisps and grit.
function sandAtlas() {
  const bytes = new Uint8Array(128 * 64 * 4)
  const noise = randomSource(3508)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 128; x++) {
      const u = ((x % 64) - 31.5) / 32,
        v = (y - 31.5) / 32
      const a = max(0, 1 - u * u - v * v)
      let coverage = a * a
      if (x >= 64) {
        const curl = 0.27 * sin(11 * u + 5 * v) + 0.17 * cos(13 * v + sin(8 * u))
        coverage *= 0.76 + curl + 0.35 * noise() + 0.12 * sin(29 * u + 22 * v)
      }
      const p = 4 * (y * 128 + x)
      bytes[p] = bytes[p + 1] = bytes[p + 2] = 255
      bytes[p + 3] = min(255, 255 * coverage)
    }
  }
  const map = new T.DataTexture(bytes, 128, 64)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// Plot each hoof from the actual canter samples at plant. The mark stays
// behind the moving leg and a replay can enter midway through a stride.
function plants({ mount, lead, blue }) {
  const sign = blue ? -1 : 1
  return strikes.map((phase, i) => {
    mount.gait(phase)
    const { x, z } = mount.toes[i]
    return { x: sign * (1.14 + x), z: sign * (1.57 + z), phase: phase - lead }
  })
}

export function tiltSand(lists, red, blue, compact) {
  const cap = compact ? 144 : 224
  const g = new T.BufferGeometry()
  function field(name, size) {
    const a = new T.BufferAttribute(new Float32Array(4 * cap * size), size).setUsage(T.StreamDrawUsage)
    g.setAttribute(name, a)
    return a
  }
  const p = field('position', 3),
    uv = field('uv', 2),
    ink = field('color', 4)
  const index = []
  for (let i = 0; i < cap * 4; i += 4) index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  g.setIndex(index)
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map: sandAtlas(),
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false
    })
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.name = 'Bellfort · churned sand'
  lists.add(mesh)
  let n = 0
  const shade = new T.Color(0x251610),
    scuff = new T.Color(0x704125)
  const earth = new T.Color(0xb58154),
    amber = new T.Color(0xedbe84),
    cream = new T.Color(0xffe1b2)
  function stamp(x, y, z, ux, uz, vy, vz, tint, alpha, air = false) {
    if (n >= cap || alpha < 0.002) return
    const start = 4 * n++
    for (let j = 0; j < 4; j++) {
      const u = j === 0 || j === 3 ? -1 : 1,
        v = j < 2 ? -1 : 1
      const k = start + j
      p.setXYZ(k, x + ux * u, y + vy * v, z + uz * u + vz * v)
      uv.setXY(k, (air ? 0.75 : 0.25) + 0.248 * u, 0.5 + 0.496 * v)
      ink.setXYZW(k, tint.r, tint.g, tint.b, alpha)
    }
  }
  function spot(x, z, w, d, color, opacity) {
    stamp(x, 0.014, z, w, 0, 0, d, color, opacity)
  }

  // Anchor the first plumes under the gauntlet and the lower harness.
  const hip = red.seat
  const breaks = [red.target.clone(), blue.target.clone()]
  const moving = new T.Vector3()
  function seatPoint() {
    return moving.copy(hip.position).add(red.mount.seat).applyMatrix4(red.lane.matrix)
  }
  red.pose(0.735)
  const glove = red.hand.clone()
  red.pose(0.91)
  const landing = seatPoint().clone()
  const body = [glove, landing]
  const tracks = [red, blue].map(actor => ({ actor, marks: plants(actor), sign: actor.blue ? -1 : 1 }))
  let rightX, rightZ
  function cloud(x, z, h, r, a, color = amber) {
    stamp(x, h, z, rightX * r, rightZ * r, 0.61 * r, 0, color, a, true)
  }
  return (t, camera) => {
    const m = camera.matrixWorld.elements,
      yaw = lists.rotation.y
    rightX = cos(yaw) * m[0] - sin(yaw) * m[2]
    rightZ = (sin(yaw) * m[0] + cos(yaw) * m[2]) * lists.scale.z
    n = 0
    for (const {
      actor: { mount, lane },
      sign
    } of tracks) {
      const { x, z } = lane.position
      spot(x, z, 0.95, 1.69, shade, 0.49)
      for (const toe of mount.toes)
        spot(x + sign * toe.x, z + sign * toe.z, 0.17, 0.25, shade, 0.77 * exp(-12 * abs(toe.y)))
    }
    if (t > 0.42) {
      const s = seatPoint()
      spot(s.x, s.z, 0.78, 0.91, shade, 0.58 * smoothstep(t, 0.42, 0.93))
    }
    // A thin spray of pale wood fibres leaves each shield with the
    // splinters. Start at the struck targets before recoil moves them.
    if (t > 0 && t < 0.32) {
      // At chase distance individual fibres fall below a pixel. Give
      // their combined spray more coverage while preserving the rail view.
      const far = smoothstep(camera.position.distanceTo(lists.position), 15, 48)
      const fade = (1 - smoothstep(t, 0.018, 0.32)) ** 2
      const opacity = 0.51 * fade + 0.28 * far * smoothstep(fade, 0.01, 0.45)
      const drift = 1 - exp(-t * 7.8)
      for (const point of breaks) {
        const sign = Math.sign(point.x)
        for (let i = 0; i < 5; i++) {
          const angle = i * 2.4
          cloud(
            point.x - drift * (0.3 + 0.35 * cos(angle)) * sign,
            point.z + drift * (0.5 * sin(angle) + 0.36) * sign,
            point.y + t * (1.34 + 2.4 * cos(angle) - 4.9 * t),
            (0.085 + drift * (0.16 + 0.11 * sin(angle))) * (1 + far),
            opacity,
            cream
          )
        }
      }
    }
    for (const { marks, sign } of tracks) {
      for (let i = 0; i < 4; i++) {
        const pin = marks[i]
        const current = floor(t / stride - pin.phase)
        for (let j = 0; j < 4; j++) {
          const at = (current - j + pin.phase) * stride
          if (at < -joustStrike) break
          const age = t - at
          const x = pin.x,
            z = pin.z - sign * at * chargeSpeed
          const fade = 1 - smoothstep(age, 1.05, 1.78)
          spot(x, z, 0.105, 0.154, scuff, 0.69 * fade)
          if (age >= 1.14) continue
          const a = (1 - smoothstep(age, 0.045, 1.14)) ** 2
          const curl = sin(i * 4.1 + at * 9.7)
          const w = 0.16 + age * (0.64 + 0.15 * curl)
          const u = x + 0.45 * age * curl
          const v = z + sign * 0.43 * (1 - exp(-5.4 * age))
          cloud(u, v, 0.041 + age * 0.41, w, 0.55 * a, earth)
          if (!compact)
            cloud(u - 0.24 * age, v + sign * 0.25 * age, 0.057 + age * 0.75, w * 0.68, 0.32 * a, cream)
          if (age < 0.3) {
            const h = age * (1.61 - 4.9 * age)
            cloud(x + age * curl, z + sign * age * 1.77, h, 0.06, 0.76 * a, scuff)
          }
        }
      }
    }
    for (const point of body) {
      const age = t - (point === glove ? 0.735 : 0.91)
      if (age < 0 || age > 1.6) continue
      const a = (1 - smoothstep(age, 0.04, 1.6)) ** 2
      const r = 1 - exp(-age * 3.18)
      for (let i = 0; i < (compact ? 7 : 14); i++) {
        const angle = i * 2.4
        const x = point.x + r * (0.25 + 0.67 * cos(angle))
        const z = point.z + r * (sin(angle) * 0.82 - 0.63)
        cloud(
          x,
          z,
          0.105 + r * (0.27 + 0.22 * sin(i * 9)),
          0.2 + r * (0.73 + 0.26 * cos(i * 3)),
          0.41 * a,
          i % 3 ? amber : cream
        )
      }
    }
    g.setDrawRange(0, 6 * n)
    for (const field of [p, uv, ink]) {
      field.clearUpdateRanges()
      field.addUpdateRange(0, 4 * n * field.itemSize)
      field.needsUpdate = true
    }
  }
}
