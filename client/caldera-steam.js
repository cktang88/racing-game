import * as T from 'three'
import { vents } from './caldera-valves.js'
import { cloudSheet } from './caldera-clouds.js'
import { randomSource } from './caldera-materials.js'
import { CALDERA_SUN } from './daylight.js'

const { min, max, cos, sin, exp, log, atan2, PI } = Math
const clamp = x => min(1, max(0, x))
const pressure = (t, duration) => clamp(t * 14) * clamp((duration - t) * 4)
const sun = new T.Vector3().fromArray(CALDERA_SUN).normalize()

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
        const churn = 0.5 + 0.5 * sin(j * 1.17 - 37 * time)
        const w = (0.31 + 0.26 * r) * (0.83 + 0.23 * churn)
        const cool = 0.71 + 0.34 * churn
        puff(
          atlas ? j : null,
          x + dx * r,
          y + dy * r,
          z + dz * r,
          w,
          w * 1.8,
          roll,
          cool,
          cool + 0.095,
          cool + 0.23,
          valve * (0.19 + 0.51 * clamp(r - 0.33))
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
        // Parcels born together share a larger roll even as small eddies
        // shear away. Shade the sunward side in the same frame as the pipe.
        const rollPhase = emitted * 8.7 + t * 1.68 + i
        const u = spread * (0.68 * cos(a) + 0.24 * sin(rollPhase))
        const v = spread * (0.72 * sin(a) + 0.18 * cos(rollPhase))
        const ex = c * u + s * v
        const ey = spread * (0.54 * sin(b.phase + t * 1.91) + 0.19 * cos(rollPhase))
        const ez = s * u - c * v
        const drift = t - (1 - exp(-2.1 * t)) / 2.1
        const X = x + dx * reach + 6.37 * drift + ex
        const Y = y + dy * reach + 2.86 * t + ey
        const Z = z + dz * reach - 2.31 * drift + ez
        const w = min(b.radius * (0.61 + 1.06 * spread), (Y - y + 0.82) * 0.76)
        const opacity =
          clamp(t * 8.4) *
          clamp((3 - t) * 0.79) *
          clamp((5 - age) * 3.2) *
          (0.25 + 0.58 * pressure(emitted, duration))
        const lit = clamp(0.41 + 0.93 * (sun.x * ex + sun.y * ey + sun.z * ez) / (spread + 0.06))
        const f = (compact ? 0.91 : 0.78) * opacity
        const roll = b.phase - t * b.turn
        puff(
          atlas ? j : null,
          X,
          Y,
          Z,
          w,
          w * 1.06,
          roll,
          0.12 + 1.18 * lit,
          0.18 + 1.07 * lit,
          0.27 + 0.91 * lit,
          f
        )
        if (j % 2 || t < 0.13) continue
        // Tangled, sunlit skin peels off as the pressure impulse fades.
        const edge = w * (0.64 + 0.19 * sin(a + t))
        puff(
          atlas ? j + 1 : null,
          X + edge * sun.x,
          Y + edge * sun.y,
          Z + edge * sun.z,
          w * 0.66,
          w * 0.51,
          -roll,
          1.81,
          1.73,
          1.56,
          f * growth * (0.44 + 0.65 * lit)
        )
      }
    }
    finish()
  }
  return { mesh, draw }
}
