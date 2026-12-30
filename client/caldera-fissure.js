import { cues } from './course-cues.js'
import { pools } from './caldera-geology.js'
import { randomSource } from './caldera-materials.js'

const { sin, cos, min, max } = Math

// Follow the fracture from the elevated lake, down the step and round
// the outside of the tied arch. Lift is the initial vertical speed (m/s).
// The second reach opens on the driver's approach to the middle span.
export const fissure = [
  { bank: 0, lake: 0, x: -190, z: 140, bearing: 1.24, lift: 20.5, radius: 3.4, delay: 0 },
  { bank: 0, lake: 1, x: -186, z: 173, bearing: 1.08, lift: 34.3, radius: 6.1, delay: 0.23 },
  { bank: 0, lake: 1, x: -171, z: 190, bearing: 0.75, lift: 30.1, radius: 4.8, delay: 0.61 },
  { bank: 1, lake: 1, x: -155, z: 205, bearing: 0.49, lift: 33.6, radius: 6.3, delay: 0 },
  { bank: 1, lake: 2, x: -126, z: 222, bearing: 0.34, lift: 29.4, radius: 5.7, delay: 0.23 },
  { bank: 1, lake: 2, x: -101, z: 225, bearing: -0.08, lift: 25.7, radius: 5.3, delay: 0.61 }
]
export const eruptionIndices = cues.caldera.flatMap(([kind], i) => kind === 'eruption' ? [i] : [])
export const eruptionLife = 11
export const streamSize = 80

// Pulse the pressure at the mouth. Parcels further up the column keep
// their original velocities even when the next pulse starts below them.
export function pressure(t) {
  if (t < 0 || t >= 4) return 0
  const fall = max(0, (t - 2.1) / 1.9)
  return (0.84 + 0.12 * cos(5.43 * t - 0.95) + 0.04 * sin(13.8 * t)) * (1 - fall * fall)
}

// Every parcel starts in the lake. The lighter skin tears into two
// pairs of fragments with opposite impulses so their centre of mass continues
// along the original parabola. No per-frame integration or replay state.
export function pour(vent, compact) {
  const random = randomSource(90317 + vent.x)
  const c = cos(vent.bearing), s = sin(vent.bearing)
  const y = pools[vent.lake][2]
  const parcels = []
  for (let i = 0; i < (compact ? streamSize : 2 * streamSize); i++) {
    // The compact prefix samples the whole discharge. Interleave extra
    // parcels at full resolution without changing any of those paths.
    const t = (4 * (i % streamSize + 0.4 * random() + (i >= streamSize ? 0.5 : 0))) / streamSize
    const power = pressure(t)
    const u = 2 * random() - 1, v = 2 * random() - 1
    const along = u * vent.radius, across = v * vent.radius * 0.42
    const surge = 1.52 * sin(4.9 * t + vent.z) + 0.84 * cos(9.3 * t + vent.x)
    const spread = surge + 1.52 * u
    const drift = 0.24 + v * 1.05
    const vy = vent.lift * power * (1.04 - 0.16 * u * u - 0.127 * random())
    const split = min(vy / 12, 0.37 + 1.12 * random())
    const fan = 1.57 + random() * 2.43
    const peel = 0.84 * random()
    parcels.push({
      start: vent.delay + t,
      x: vent.x + along * c - across * s,
      z: vent.z + along * s + across * c,
      y, vy,
      vx: c * spread - s * drift,
      vz: s * spread + c * drift,
      split,
      dx: c * fan - s * peel,
      dz: s * fan + c * peel,
      dy: 2.3 * random() - 1.15,
      size: (1.85 + 1.83 * random()) * power * (0.67 + vent.radius * 0.055),
      heat: 0.69 + 0.55 * random(),
      spin: random() * 2.1 - 1.05,
      phase: random() * 6.283
    })
  }
  return parcels
}

export function flight(out, p, t, fragment = 0) {
  const free = fragment * max(0, t - p.split)
  out.x = p.x + p.vx * t + p.dx * free
  out.y = p.y + (p.vy - 4.905 * t) * t + p.dy * free
  out.z = p.z + p.vz * t + p.dz * free
  return out
}
