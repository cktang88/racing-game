import * as T from 'three'
import { seeded, tau } from './nami-batch.js'
import { uploadPrefix } from './wet-buffer.js'

// A soft incandescent core that scales from a pinprick to the illuminated
// haze. Keep all of it in a single depth-tested batch on both backends.
function flare() {
  const data = new Uint8Array(32 * 32 * 4).fill(255)
  for (let i = 0; i < 1024; i++) {
    const r2 = (((i % 32) - 15.5) ** 2 + ((i >> 5) - 15.5) ** 2) / 256
    data[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - r2) * Math.exp(-4 * r2))
  }
  const map = new T.DataTexture(data, 32, 32)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Burst time, longitudinal/lateral offsets, altitude, reach, emission RGB.
// The second volley is low over the cranes on the rising port approach.
const bridge = [
  [0.43, 0, 41, 16, 17, 1, 0.38, 0.09],
  [0.86, 36, -56, 23, 19, 1, 0.055, 0.19],
  [1.48, 70, 30, 24, 17, 0.15, 0.55, 1],
  [2.12, 82, -18, 27, 15, 1, 0.43, 0.12]
]
const quay = [
  [0.43, 0, 72, 14, 16, 1, 0.07, 0.2],
  [0.86, 18, -16, 15.5, 10, 1, 0.48, 0.13],
  [1.48, 60, 86, 19, 15, 0.15, 0.48, 1],
  [2.12, 76, 44, 18, 11, 1, 0.28, 0.075]
]

export function harbourShow(group, track, software) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: flare(),
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      fog: false,
      toneMapped: false
    }),
    software ? 620 : 1810
  )
  mesh.name = 'Nami · Harbour fireworks and foundry sparks'
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.visible = false
  mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
  const colour = new T.Color()
  mesh.setColorAt(0, colour)
  mesh.instanceColor.setUsage(T.StreamDrawUsage)
  group.add(mesh)
  const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
  // The wet deck is drawn after the show. Reuse its grain, puddle masks
  // and local road tangents for these short-lived coloured sources.
  const lights = Array.from({ length: 4 }, () => ({ color: new T.Color() }))
  let active = 0
  function spill(x, y, z, r, g, b, size, gain) {
    const light = lights[active++]
    light.x = x
    light.y = y
    light.z = z
    light.color.setRGB(r, g, b)
    light.size = size
    light.gain = gain
  }
  group.userData.harbourLights = project => {
    for (let i = 0; i < active; i++) {
      const light = lights[i]
      project(light.x, light.y, light.z, light.color, light.size, light.gain)
    }
  }
  const mat = new T.Matrix4(),
    axis = new T.Vector3(),
    dir = new T.Vector3()
  const up = new T.Vector3(),
    back = new T.Vector3(),
    eye = new T.Vector3()
  let lite
  function streak(x, y, z, vx, vy, vz, width, red, green, blue) {
    if ((eye.x - x) * back.x + (eye.y - y) * back.y + (eye.z - z) * back.z < 2) return
    if (!vx && !vy && !vz) return
    dir.set(vx, vy, vz)
    axis.crossVectors(dir, back).setLength(width)
    mat.makeBasis(axis, dir, back).setPosition(x, y, z)
    mesh.setMatrixAt(mesh.count, mat)
    mesh.setColorAt(mesh.count++, colour.setRGB(red, green, blue))
  }
  function glow(x, y, z, size, r, g, b) {
    streak(x, y, z, up.x * size, up.y * size, up.z * size, size, r, g, b)
  }
  const rand = seeded(27493)
  const stars = Array.from({ length: software ? 44 : 88 }, () => {
    const a = rand() * tau,
      y = rand() * 2 - 1,
      r = Math.sqrt(1 - y * y)
    return {
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r,
      v: 0.7 + rand() * 0.4,
      life: 0.9 + rand() * 1.12,
      phase: rand() * tau
    }
  })
  // Project the image of the shell onto the sea plane. Several broken
  // strips rather than one bright patch keep the city reflections visible.
  const ripples = Array.from({ length: 36 }, () => ({
    along: rand() - 0.5,
    across: (rand() - 0.5) * 8,
    phase: tau * rand()
  }))
  // Let the shell climb on a slant, leaving hot fragments below the head.
  // Each fragment separates at a fixed time on the same parabolic path.
  function lift(p, t, r, g, b) {
    const { x, y, z, vx, vy, vz, flight } = p
    if (t < -flight || t > 1.3) return
    if (t < 0) {
      const X = x + vx * t, Y = y + t * (vy - 4.9 * t), Z = z + vz * t
      const length = Math.min(0.2, t + flight)
      const dx = vx * length, dy = (vy - 9.8 * t + 4.9 * length) * length, dz = vz * length
      glow(X, Y, Z, 1.52, 8, 5, 2)
      glow(X, Y, Z, 6.2, 1.34, 0.36, 0.061)
      streak(X - dx / 2, Y - dy / 2, Z - dz / 2, dx * 1.9, dy * 1.9, dz * 1.9, 0.79, 4.1, 1.43, 0.23)
    }
    const count = lite ? 14 : 30
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count
      const e = -flight * f, age = t - e
      if (age < 0 || age > 1.3) continue
      const s = stars[i]
      const X = x + vx * e + (2.4 + 2 * s.x) * age
      const Y = y + e * (vy - 4.9 * e) + (2 + 2.2 * s.y - 3.6 * age) * age
      const Z = z + vz * e + 1.2 * s.z * age
      const power = Math.max(0, 1 - age * 2.3) * (1 + s.y * 0.6)
      if (power) glow(X, Y, Z, 0.79, 4.1 * power, 1.64 * power, 0.14 * power)
      if (i % 2) continue
      // Afterglow reveals a ribbon of smoke. It spreads with the wind
      // and picks up the colour of the shell at the instant of ignition.
      const white = 0.093 * (1 - age / 1.3)
      const light = (t < 0 ? 0 : 0.49 * Math.exp(-t * 2.6)) * (1 - f * 0.57)
      glow(
        X, Y + 3.6 * age * age, Z, 1.9 + age * (4.3 + 1.4 * s.z),
        white + r * light, white + g * light, white + b * light
      )
    }
  }
  function reflection(p, t, r, g, b) {
    const dx = p.x - eye.x,
      dz = p.z - eye.z
    const length = Math.hypot(dx, dz)
    if (length < 15) return
    const ratio = eye.y / (eye.y + p.y)
    for (let i = 0; i < (lite ? 16 : 36); i++) {
      const w = ripples[i]
      const k = ratio + (1.22 - ratio) * (0.5 + w.along)
      const x = eye.x + k * dx + (dz * w.across) / length,
        z = eye.z + k * dz - (dx * w.across) / length
      const f = (0.65 + 0.35 * Math.sin(w.phase + 9 * t)) * (1 - Math.abs(w.along)) * (1 - t / 2.1)
      axis.set(dz, 0, -dx).setLength(5.1 + 6.7 * f)
      dir.set(dx, 0, dz).setLength(2.8 + f * 4)
      mat.makeBasis(axis, dir, back).setPosition(x, 0.12, z)
      mesh.setMatrixAt(mesh.count, mat)
      mesh.setColorAt(mesh.count++, colour.setRGB(r * f, g * f, b * f))
    }
  }
  function shell(p, t, radius, r, g, b) {
    if (t < -p.flight || t > 2.1) return
    const { x, y, z } = p
    lift(p, t, r, g, b)
    if (t < 0) return
    if (location === 1578) reflection(p, t, r, g, b)
    const flash = 6 * Math.exp(-t * 10)
    const haze = flash + 0.45 * (1 - t / 2.1)
    glow(x, y, z, 15 + t * 40, haze * r, haze * g, haze * b)
    glow(x, y, z, 6 + t * 8, flash * 2, flash * 1.5, flash)
    const size = radius * (1 - Math.exp(-1.6 * t))
    spill(x, y - 1.5 * t * t, z, r, g, b, 3 + 1.4 * size, 3.8 * (1 - t / 2.1) + flash * 0.62)
    const speed = (radius - size) * 1.6
    const dt = Math.min(t, 0.4)
    const age = Math.min(t, 0.72)
    const trail = (speed * (Math.exp(age * 1.6) - 1)) / 1.6
    const count = lite ? 44 : 88
    for (let i = 0; i < count; i++) {
      const s = stars[i]
      if (t >= s.life) continue
      const a = size * s.v
      const X = x + s.x * a,
        Y = y + s.y * a - 3 * t * t,
        Z = z + s.z * a
      const f = Math.min(1, (s.life - t) * 2) * (1 + 0.4 * Math.cos(t * 26 + s.phase))
      glow(X, Y, Z, 0.86, (r + 0.45) * f * 4, (g + 0.28) * f * 4, (b + 0.1) * f * 4)
      const vx = s.x * speed * s.v,
        vy = s.y * speed * s.v - 6 * t,
        vz = s.z * speed * s.v
      streak(
        X - (vx * dt) / 2,
        Y - (vy * dt) / 2,
        Z - (vz * dt) / 2,
        vx * dt * 1.65,
        vy * dt * 1.65,
        vz * dt * 1.65,
        0.53,
        3 * r * f,
        3 * g * f,
        3 * b * f
      )
      // The luminous dust at the back of the trail follows the original
      // higher trajectory as the burning head drops under gravity.
      if (!lite && t > 0.4) {
        const length = trail * s.v
        const dx = s.x * length - vx * dt
        const dy = s.y * length - 3 * age * (2 * t - age) - vy * dt
        const dz = s.z * length - vz * dt
        streak(
          X - vx * dt - dx / 2,
          Y - vy * dt - dy / 2,
          Z - vz * dt - dz / 2,
          dx * 1.6,
          dy * 1.6,
          dz * 1.6,
          0.39,
          r * f,
          g * f,
          b * f
        )
      }
      glow(X, Y, Z, 3.9, 0.44 * r * f, 0.44 * g * f, 0.44 * b * f)
    }
  }

  // The three overhead steel plant lamps as surveyed in nami-foundry.
  const showers = Array.from({ length: software ? 240 : 600 }, (_, i) => {
    const nozzle = (i % 3) - 1
    const x = 189.855 + nozzle * 7.71
    const vx = (rand() - 0.5) * 13,
      vy = -7 - rand() * 9,
      vz = (rand() - 0.5) * 6
    const start = 0.09 + (nozzle === 0 ? 0.38 : nozzle === 1 ? 0.16 : 0) + rand() * 1.55
    // Solve the intersection with the sloping road at s=2376.
    const fall = 24.71 + 0.152 * (525.71 - 526.13) - 0.052 * (x - 189)
    const d = vy - 0.152 * vz + 0.052 * vx
    const impact = (d + Math.sqrt(d * d + 20 * (38.57 - fall))) / 10
    return { x, vx, vy, vz, start, impact, heat: rand() }
  })
  function foundry(age) {
    for (let i = 0; i < (lite ? 240 : 600); i++) {
      const s = showers[i],
        t = age - s.start
      if (t < 0 || t > s.impact + 0.46) continue
      const bounce = Math.max(0, t - s.impact)
      const x = s.x + s.vx * t,
        z = 525.71 + s.vz * t
      const y = bounce
        ? 24.81 + 0.152 * (z - 526.13) - 0.052 * (x - 189) + bounce * (2.3 - 5 * bounce)
        : 38.57 + t * (s.vy - 5 * t)
      const f = (0.45 + s.heat) * (1 - bounce / 0.46)
      const vy = bounce ? 2.3 - 10 * bounce : s.vy - 10 * t
      const width = 0.09 + s.heat * 0.1
      streak(x, y, z, s.vx * 0.085, vy * 0.085, s.vz * 0.085, width, 6 * f, 1.95 * f, 0.22 * f)
      if (bounce && !lite) {
        axis.set(0.944, 0, 0.326).multiplyScalar(0.69)
        dir.set(-0.326, 0.161, 0.944).multiplyScalar(2.4)
        mat.makeBasis(axis, dir, back).setPosition(x, 24.77 + 0.152 * (z - 526.13) - 0.052 * (x - 189), z)
        mesh.setMatrixAt(mesh.count, mat)
        mesh.setColorAt(mesh.count++, colour.setRGB(f * 0.82, f * 0.19, f * 0.034))
      }
      glow(x, y, z, width * 4, 0.55 * f, 0.11 * f, 0.016 * f)
    }
    for (let i = -1; i <= 1; i++) {
      const t = age - (i === 0 ? 0.47 : i === 1 ? 0.25 : 0.09)
      if (t < 0 || t > 1.75) continue
      const f = Math.min(1, (1.75 - t) * 5) * (1 + Math.sin(t * 64) * 0.2)
      const x = 189.855 + i * 7.71
      spill(x, 38.45, 525.71, 1, 0.31, 0.054, 5.5, f * Math.min(2.7, 18 * t))
      glow(x, 38.45, 525.71, 3, 7 * f, 4 * f, 1.9 * f)
      glow(x, 37.8, 525.71, 14, 1.7 * f, 0.35 * f, 0.045 * f)
    }
  }

  let location, centres
  return (kind, station, side, age, camera, scale) => {
    active = 0
    mesh.visible = false
    mesh.count = 0
    if (!kind || !camera || !(age >= 0 && age < 5)) return
    lite = software || scale < 0.8
    up.setFromMatrixColumn(camera.matrixWorld, 1)
    back.setFromMatrixColumn(camera.matrixWorld, 2)
    eye.setFromMatrixPosition(camera.matrixWorld)
    if (kind === 'foundry') foundry(age)
    if (kind === 'shells') {
      const schedule = station === 166 ? bridge : quay
      if (station !== location) {
        location = station
        centres = schedule.map(([time, ds, lateral, height]) => {
          const p = track.sample(station + ds, side * lateral)
          const flight = Math.min(time, 0.61)
          // Cross the bridge stays instead of tracing the same diagonal.
          const cross = (station === 166 ? -21 : 14) * Math.sign(side * lateral)
          const y = p.y + height
          return {
            x: p.x, y, z: p.z, flight,
            vx: cross * Math.cos(p.heading),
            vy: Math.min(y - 2.4, height + 5) / flight - 4.9 * flight,
            vz: cross * Math.sin(p.heading)
          }
        })
      }
      for (let i = 0; i < schedule.length; i++) {
        const s = schedule[i]
        shell(centres[i], age - s[0], s[4], s[5], s[6], s[7])
      }
    }
    if (mesh.count) {
      mesh.visible = true
      upload(mesh.count)
    }
  }
}
