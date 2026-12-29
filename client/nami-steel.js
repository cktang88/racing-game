import { seeded } from './nami-batch.js'

// Tap holes in the three middle bays of the elevated blast mains.
// The ironwork, incandescent lips and falling fragments share one origin.
export const taps = [0.09, 0.47, 0.25].map((start, i) => ({
  x: 189.855 + (i - 1) * 7.71,
  y: 38.16,
  z: 525.71,
  start
}))


// Aim each grain at an actual patch of the descent. The outside taps
// pour almost vertically. The middle splits to either side, leaving the
// vanishing point and the inside of the bend clear for the driver.
function grain(track, rand, i) {
  const j = i % taps.length
  const tap = taps[j]
  const side = j - 1 || (rand() < 0.5 ? -1 : 1)
  const landing = 2376.4 + (j - 1) * 2.45 + (rand() - 0.5) * 5.9
  const offset = side * (4.65 + rand() * 3.6)
  const { x, y, z, heading, pitch, curvature } = track.sample(landing, offset)
  const vy = -7 - rand() * 8.3
  const impact = (vy + Math.sqrt(vy * vy + 19.62 * (tap.y - y - 0.045))) / 9.81
  const vx = (x - tap.x) / impact, vz = (z - tap.z) / impact
  const c = Math.cos(heading), s = Math.sin(heading)
  const grade = Math.tan(pitch) / (1 - offset * curvature)
  // Retain a little horizontal momentum after the impact. Most grains
  // shatter and cool quickly, a few skip a metre or two down the hill.
  const along = (vx * s - vz * c) * 0.42 + rand() * 3.7 - 1.26
  const cross = (vx * c + vz * s) * 0.19 + rand() * 4.1 - 2.05
  const life = 0.19 + 0.36 * rand()
  const clearance = side * cross > 0 ? 8.52 - Math.abs(offset) : Math.abs(offset) - 4.06
  const across = cross * Math.min(1, clearance / (life * Math.abs(cross) + 0.05))
  const heat = rand()
  // A second puff of hot fragments on the last hiss at 1.19 seconds.
  const start = rand() < 0.18 ? 1.19 + rand() * 0.21 : tap.start + rand() * 1.54
  return {
    tap, start, impact, vx, vy, vz, x, y: y + 0.045, z, c, s, grade, life, heat,
    dx: across * c + along * s, dz: across * s - along * c, dy: grade * along,
    width: 0.047 + 0.057 * heat, shutter: 0.021 + rand() * 0.037
  }
}

export function steelCascade(track, software, glow, streak, spill, glint) {
  const rand = seeded(81691)
  const grains = Array.from({ length: software ? 240 : 600 }, (_, i) => grain(track, rand, i))
  return function foundry(age, lite) {
    for (const { x, y, z, start } of taps) {
      const t = age - start
      if (t < 0 || t > 1.75) continue
      const pulse = Math.max(0, 1 - Math.abs(age - 1.24) * 6)
      const f = Math.min(1, (1.75 - t) * 5) * (1 + Math.sin(t * 64) * 0.13 + 0.36 * pulse)
      spill(x, y, z, 1, 0.31, 0.054, 5.5, f * Math.min(2.7, 18 * t))
      glow(x, y - 0.06, z, 1.42, 9 * f, 5 * f, 2.2 * f)
      glow(x, y - 0.46, z, 4.4, 1.77 * f, 0.41 * f, 0.047 * f)
      glow(x, y - 0.24, z + 1.36, 11.6, 0.41 * f, 0.089 * f, 0.009 * f)
    }
    for (let i = 0; i < (lite ? 240 : grains.length); i++) {
      const p = grains[i], t = age - p.start
      if (t < 0 || t >= p.impact + p.life) continue
      const bounce = t - p.impact
      const f = 0.32 + p.heat * 0.87
      if (bounce < 0) {
        const x = p.tap.x + p.vx * t, z = p.tap.z + p.vz * t
        const y = p.tap.y + t * (p.vy - 4.905 * t)
        const vy = p.vy - 9.81 * t
        const hot = 1 - t / p.impact
        // End the exposure at the grain so a falling tail never pierces
        // the asphalt. The core cools from white to burnt orange.
        const u = Math.min(p.shutter, t)
        const dx = p.vx * u, dy = (vy + 4.905 * u) * u, dz = p.vz * u
        streak(x - dx / 2, y - dy / 2, z - dz / 2, dx, dy, dz, p.width,
          5.8 * f, (0.73 + 2.6 * hot) * f, (0.061 + 0.82 * hot * hot) * f)
        glow(x, y, z, p.width * 2.17, 2 * f, 0.61 * f, 0.082 * f)
      } else {
        const x = p.x + p.dx * bounce, z = p.z + p.dz * bounce
        const base = p.y + p.dy * bounce
        const y = base + 4.905 * (p.life - bounce) * bounce
        const vy = p.dy + 4.905 * (p.life - 2 * bounce)
        const g = f * (1 - bounce / p.life)
        streak(x, y, z, p.dx * 0.071, vy * 0.071, p.dz * 0.071, p.width, 4.8 * g, g, 0.082 * g)
        glint(p, x, base, z, g)
        if (bounce < 0.095) {
          const flash = f * (1 - bounce / 0.095)
          glow(p.x, p.y, p.z, 0.65, 2.81 * flash, 0.77 * flash, 0.076 * flash)
        }
      }
    }
  }
}
