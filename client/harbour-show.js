import * as T from 'three'
import { seeded, tau } from './nami-batch.js'
import { harbourShells } from './nami-shells.js'
import { bridgeSalute } from './nami-salute.js'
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
      // Afterglow reveals a ribbon of smoke. It spreads with the wind
      // and picks up the colour of the shell at the instant of ignition.
      const white = 0.043 * (1 - age / 1.3)
      const light = (t < 0 ? 0 : 0.22 * Math.exp(-t * 2.6)) * (1 - f * 0.57)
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
  function shell(p, t, overWater) {
    if (t < -p.flight || t > 2.82) return
    const { x, y, z, r, g, b, radius, tail, drag } = p
    lift(p, t, r, g, b)
    if (t < 0) return
    // Smoke pockets catch the flash, then rise in the harbour breeze.
    // Leave gaps in each cloud where the skyline can still be seen.
    const blast = 6 * Math.exp(-t * 10)
    const embers = 0.39 * Math.exp(-t * 1.84)
    const fill = 0.044 * (1 - t / 2.82)
    const spread = radius * (0.28 + 0.47 * t)
    for (let i = 0; i < (lite ? 7 : 14); i++) {
      const s = stars[i]
      const X = x + 2.4 * t + spread * s.x, Y = y + 1.6 * t + spread * s.y * 0.58
      glow(X, Y, z + spread * s.z, (9 + 7.3 * t) * s.v,
        fill + r * embers, fill + g * embers, fill * 1.3 + b * embers)
    }
    if (t > 2.1) return
    if (overWater) reflection(p, t, r, g, b)
    glow(x, y, z, 15 + t * 38, blast * r, blast * g, blast * b)
    glow(x, y, z, 6 + t * 8, blast * 2, blast * 1.5, blast)
    // Integrate linear drag, gravity and wind at the burning tip and
    // two earlier samples. Curved tails survive the turn into descent.
    const middle = Math.max(0, t - tail), end = Math.max(0, t - 2.3 * tail)
    const reach = radius * (1 - Math.exp(-drag * t))
    const mid = radius * (1 - Math.exp(-drag * middle))
    const aft = radius * (1 - Math.exp(-drag * end))
    const dt = t - reach / (radius * drag)
    const dm = middle - mid / (radius * drag)
    const de = end - aft / (radius * drag)
    const fall = 9.81 / drag
    spill(x + 1.8 * dt, y - fall * dt, z, r, g, b, 3 + 1.4 * reach, 3.8 * (1 - t / 2.1) + blast * 0.62)
    for (let i = 0; i < (lite ? 44 : 88); i++) {
      const s = p.charge[i]
      if (t >= s.life) continue
      const X = x + s.x * reach + 1.8 * dt,
        Y = y + s.y * reach - fall * dt,
        Z = z + s.z * reach
      const flicker = 0.79 + 0.37 * Math.cos(t * 26 + s.phase)
      const f = Math.min(1, (s.life - t) * 2.35) * flicker
      const white = s.flash ? 0.98 : 0.19
      glow(X, Y, Z, 0.83, (r + white) * f * 4, (g + 0.83 * white) * f * 4, (b + 0.64 * white) * f * 4)
      const dx = s.x * (reach - mid) + 1.8 * (dt - dm)
      const dy = s.y * (reach - mid) - fall * (dt - dm)
      const dz = s.z * (reach - mid)
      streak(
        X - dx / 2, Y - dy / 2, Z - dz / 2,
        dx * 1.88, dy * 1.88, dz * 1.88, 0.44,
        3.4 * r * f, 3.4 * g * f, 3.4 * b * f
      )
      if (!lite && middle > 0) {
        const u = s.x * (mid - aft) + 1.8 * (dm - de)
        const v = s.y * (mid - aft) - fall * (dm - de)
        const w = s.z * (mid - aft)
        streak(
          X - dx - u / 2, Y - dy - v / 2, Z - dz - w / 2,
          u * 1.93, v * 1.93, w * 1.93, 0.35,
          1.45 * r * f, 1.45 * g * f, 1.45 * b * f
        )
      }
      glow(X, Y, Z, 3.7, 0.41 * r * f, 0.41 * g * f, 0.41 * b * f)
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

  const volleys = new Map()
  const salute = bridgeSalute(track, glow, streak, spill)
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
    if (kind === 'salute') salute(age, lite)
    if (kind === 'shells') {
      if (!volleys.has(station)) volleys.set(station, harbourShells(track, station, side, stars))
      for (const p of volleys.get(station)) shell(p, age - p.time, station === 1578)
    }
    if (mesh.count) {
      mesh.visible = true
      upload(mesh.count)
    }
  }
}
