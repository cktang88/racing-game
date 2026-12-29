import * as T from 'three'
import { vents } from './caldera-valves.js'
import { cloudSheet } from './caldera-clouds.js'
import { randomSource } from './caldera-materials.js'

const { min, max, cos, sin, exp, log, atan2, PI } = Math
const clamp = x => min(1, max(0, x))
const pressure = (t, duration) => clamp(t * 14) * clamp((duration - t) * 4)

// Two pressure drops and a second discharge from the uphill valve. The
// relief springs open at the same times as the hiss in the driver's ear.
export function steamShow(group, track, software, fallback) {
  const atlas = group.userData.calderaDust
  const material = new T.MeshBasicMaterial({
    map: atlas || fallback,
    vertexColors: true,
    transparent: true,
    depthWrite: false
  })
  const count = software ? 34 : 68
  const { mesh, begin, puff, finish } = cloudSheet(group, 'Caldera · relief', count * 3 + 22, material)
  const outlets = vents.map(({ station, x, y, dx, dy }, i) => {
    const random = randomSource(47051 + 11 * i)
    const p = track.sample(station, x)
    const c = cos(p.heading),
      s = sin(p.heading)
    const bursts = Array.from({ length: count }, (_, j) => ({
      when: ((j % 34) + 0.21 * random() + (j >= 34 ? 0.5 : 0)) / 34,
      phase: 2 * PI * random(),
      pressure: 0.8 + 0.42 * random(),
      radius: 0.69 + 0.64 * random(),
      turn: 2 * random() - 1
    }))
    return {
      x: p.x,
      y: p.y + y,
      z: p.z,
      c,
      s,
      dx: c * dx,
      dy,
      dz: s * dx,
      bursts,
      start: i ? 0.54 : 0.12,
      duration: i ? 1.94 : 1.42
    }
  })

  function draw(age, camera, compact) {
    mesh.visible = false
    if (age <= 0 || age >= 5) return
    if (!begin(camera)) return
    const e = camera.matrixWorld.elements
    const n = compact ? 34 : count
    for (let i = outlets.length - 1; i >= 0; i--) {
      const { x, y, z, c, s, dx, dy, dz, start, duration, bursts } = outlets[i]
      const time = age - start
      if (time <= 0) continue
      // Project the elbow tangent onto the lens. A tight, nearly clear
      // throat joins the larger white column where the steam condenses.
      const roll = atan2(-(dx * e[0] + dy * e[1] + dz * e[2]), dx * e[4] + dy * e[5] + dz * e[6])
      for (let j = 0; j < 11; j++) {
        const r = 0.21 + j * 0.32
        const t = -log(1 - r / 9.7) / 3.4
        const valve = pressure(time - t, duration)
        if (!valve) continue
        const w = (0.38 + 0.24 * r) * (0.93 + 0.11 * sin(j + 47 * time))
        puff(
          atlas ? j : null,
          x + dx * r,
          y + dy * r,
          z + dz * r,
          w,
          w * 1.8,
          roll,
          1.26,
          1.32,
          1.46,
          valve * (j ? 0.77 : 0.24)
        )
      }

      // Pressure falls rapidly outside the nozzle. Hot vapour continues
      // to rise as the easterly crosswind bends the plume back down the
      // hill. Eddies roll at different rates around the rising core.
      for (let j = n - 1; j >= 0; j--) {
        const b = bursts[j]
        const emitted = b.when * duration
        const t = time - emitted
        if (t <= 0 || t > 3) continue
        const pulse = i ? max(0, 1 - Math.abs(emitted - 0.62) * 4.2) : 0
        const impulse = b.pressure * (1.03 + 0.53 * pulse)
        const reach = 9.7 * (1 - exp(-3.4 * t)) * impulse
        const growth = 1 - exp(-1.77 * t)
        const spread = 3.4 * growth + t * 0.94
        const a = b.phase + 1.78 * t * b.turn
        const u = 0.68 * spread * cos(a)
        const v = 0.72 * spread * sin(a)
        const drift = t - (1 - exp(-2.1 * t)) / 2.1
        const X = x + dx * reach + 6.37 * drift + c * u + s * v
        const Y = y + dy * reach + 2.86 * t + 0.52 * spread * sin(b.phase + t * 1.91)
        const Z = z + dz * reach - 2.31 * drift + s * u - c * v
        const w = min(b.radius * (0.67 + 1.16 * spread), (Y - y + 0.82) * 0.76)
        const opacity =
          clamp(t * 8.4) *
          clamp((3 - t) * 0.79) *
          clamp((5 - age) * 3.2) *
          (0.25 + 0.58 * pressure(emitted, duration))
        const lit = clamp(0.53 + 0.32 * sin(b.phase + t * 1.91) + 0.25 * cos(a))
        const f = (compact ? 0.85 : 0.64) * opacity
        const roll = b.phase - t * b.turn
        puff(
          atlas ? j : null,
          X,
          Y,
          Z,
          w,
          w * 1.06,
          roll,
          0.26 + 1.06 * lit,
          0.34 + 0.96 * lit,
          0.45 + 0.82 * lit,
          f
        )
        if (j % 2 || t < 0.13) continue
        // Tangled, sunlit skin peels off as the pressure impulse fades.
        puff(
          atlas ? j + 1 : null,
          X - w * 0.39,
          Y + w * 0.41,
          Z - w * 0.34,
          w * 0.74,
          w * 0.56,
          -roll,
          1.81,
          1.73,
          1.56,
          f * growth * 0.83
        )
      }
    }
    finish()
  }
  return { mesh, draw }
}
