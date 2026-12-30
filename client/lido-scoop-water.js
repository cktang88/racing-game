import * as T from 'three'
import { scoop } from './lido-scoop.js'

const { min, max, exp } = Math
const { smoothstep } = T.MathUtils

// Draw in the two pools that already carry the breakers. The market,
// harbour jump and aqueduct are never in the same view.
export function scoopWater(seeds, pose, spray, veil, write) {
  const aircraft = {}
  const bank = new T.Euler(0, 0, 0, 'YZX')
  const source = new T.Vector3()
  const centre = new T.Vector3(116, 12, 274)
  const ahead = new T.Vector3()
  const count = min(veil.instanceMatrix.count, spray.instanceMatrix.count)

  // Two scoops open behind the step. Start each parcel at the earlier
  // hull position and keep its velocity as the aircraft climbs away.
  const water = Array.from({ length: count }, (_, i) => {
    const [a, b, c, d, e] = seeds[i]
    const side = i % 2 ? 1 : -1
    // Spread even a short prefix over the full drop on compact screens.
    const birth = 1.03 + 1.27 * ((i * 0.618034 + a * 0.004) % 1)
    const p = scoop(birth, aircraft)
    bank.set(p.roll, p.yaw, p.pitch)
    source.set(-2.46 + 1.45 * d, -1.03, side * (0.28 + 0.69 * b)).applyEuler(bank)
    const y = p.y + source.y
    const vy = 0.47 * p.vy - 8.1 - c * 10
    return {
      birth,
      side,
      x: p.x + source.x,
      y,
      z: p.z + source.z,
      vy,
      vx: p.vx * (0.49 + 0.4 * b) + side * 7.4 * e,
      vz: p.vz * (0.46 + 0.4 * b),
      fall: (vy + Math.sqrt(vy * vy + 19.62 * y)) / 9.81
    }
  })
  return (camera, t, stride) => {
    if (t == null || !camera || t < -2.3 || t > 5.5) return
    if (camera.position.distanceToSquared(centre) > 280 ** 2) return
    if (ahead.copy(centre).applyMatrix4(camera.matrixWorldInverse).z > 39) return
    veil.material.opacity = 0.91
    // Keep the broad translucent fans sparse. Tiny opaque drops fill
    // their edges without overpainting the same pixels on the water.
    const fans = Math.ceil((0.32 * count) / stride)
    // Air drag quickly strips off the forward speed. The larger drops
    // punch through the wind, while white mist fills the gap behind them.
    for (let i = 0; i < count / stride; i++) {
      const [a, b, c, d, e] = seeds[i]
      const { birth, side, x, y, z, vx, vy, vz, fall } = water[i]
      const age = t - birth
      if (age <= 0) {
        if (i >= fans || t > 1.32) continue
        // A wide fan blows back from the hull before lift-off.
        const lag = a * 1.48 + max(0, t)
        if (lag >= 1.48) continue
        const hull = scoop(t - lag, aircraft)
        const spread = side * (1.6 + lag * (7 + c * 8))
        const rise = max(0, lag * (6 + d * 3 - 5.1 * lag))
        pose.position.set(hull.x + spread, 0.12 + rise, hull.z + spread * 0.16)
        const width = min(1, (1.48 - lag) * 2) * (3 + lag * 5)
        pose.quaternion.copy(camera.quaternion)
        pose.rotateZ(side * (0.9 + e * 0.64))
        pose.scale.set(width, width * 1.53, 1)
        write(true, 1.3 + b * 0.71)
        continue
      }
      const splash = max(0, age - fall)
      if (splash > 0.96 || (splash && i >= fans)) continue
      const drag = 6.7 + 1.5 * d
      const travel = (1 - exp(-age * drag)) / drag
      const drift = age * (4.45 + side * (1.25 + 9.58 * c))
      const radius = (2.41 + 8.92 * age + 8.41 * splash) * (0.73 + e * 0.55)
      const fade = min(1, age * 18, (0.96 - splash) * 1.46)
      const ht = splash ? splash * (4.8 - 4.905 * splash) : y + age * (vy - 4.905 * age)
      pose.position.set(x + vx * travel + drift, max(0.15, ht), z + vz * travel + age * (1.2 + 5.52 * e))
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(splash ? 1.57 : -0.71 * exp(-age * 3) + side * (b - 0.36) * 0.84)
      if (i < fans || age < 0.76) {
        const size = radius * fade * (i < fans ? 1 : 1 - smoothstep(age, 0.39, 0.76))
        pose.scale.set(size * (splash ? 0.23 : 0.87), size * 1.42, 1)
        const sun = 0.36 + 1.32 * smoothstep(age, 0, 0.81) + 0.29 * b - side * 0.17
        write(true, sun, side === 1 ? 0xacddeb : 0xf4fdff)
      }
      if (splash) continue
      pose.position.x += side * age * (3.1 + 4.7 * d)
      pose.position.y += age * (1.77 - c * 4)
      if (pose.position.y < 0) continue
      const size = (0.017 + 0.053 * d) * fade
      pose.scale.set(size, size * (2.3 + 6.2 * e), size)
      write(false, 1.7 + 0.94 * c)
    }
  }
}
