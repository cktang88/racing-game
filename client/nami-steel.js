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

// Fragments from a hot impact leave a short spray and a veil of steam.
// It peels away in the crosswind while the embers skip along the ground.
function splatter(p, t, f, glow, streak) {
  const u = t / p.life
  const haze = Math.sin(u * Math.PI) * f
  glow(p.x + 1.16 * t, p.y + 1.85 * t, p.z - 0.5 * t, 1.76 + 2.1 * u,
    0.093 * haze, 0.052 * haze, 0.031 * haze)
  if (t > 0.19) return
  const flash = (1 - t / 0.19) * f
  for (let k = -1; k <= 1; k += 2) {
    const vx = 2.2 * k * p.s - p.dx * 0.55
    const vz = -2.2 * k * p.c - p.dz * 0.55
    const vy = 2.13 + p.life + k * (p.grade * 2.2 + 0.57)
    const y = p.y + t * (vy - 4.905 * t)
    streak(p.x + t * vx, y, p.z + t * vz, 0.09 * vx, 0.09 * (vy - 9.81 * t), 0.09 * vz,
      0.084, 5.2 * flash, 1.46 * flash, 0.11 * flash)
  }
}

export function steelCascade(track, software, glow, streak, spill, glint) {
  const rand = seeded(81691)
  const grains = Array.from({ length: software ? 240 : 600 }, (_, i) => grain(track, rand, i))
  return function foundry(age, lite, eye) {
    // Prevent subpixel grains from winking in and out at the far end
    // of the straight. Preserve the fine width as the car passes under.
    const d = Math.hypot(eye.x - taps[1].x, eye.z - taps[1].z)
    const far = Math.min(1, Math.max(0, (d - 16) / 42))
    const width = lite ? 1.29 + 1.59 * far : 1 + 0.84 * far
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
        const u = Math.min(p.shutter * (1 + 0.37 * far), t)
        const dx = p.vx * u, dy = (vy + 4.905 * u) * u, dz = p.vz * u
        streak(x - dx / 2, y - dy / 2, z - dz / 2, dx, dy, dz, p.width * width,
          5.8 * f, (0.73 + 2.6 * hot) * f, (0.061 + 0.82 * hot * hot) * f)
        glow(x, y, z, p.width * width * 2.17, 2 * f, 0.61 * f, 0.082 * f)
        if (p.heat > 0.83) {
          glow(x, y, z, 0.91 + 1.23 * far, 0.44 * f, 0.116 * f, 0.018 * f)
        }
      } else {
        const x = p.x + p.dx * bounce, z = p.z + p.dz * bounce
        const base = p.y + p.dy * bounce
        const y = base + 4.905 * (p.life - bounce) * bounce
        const vy = p.dy + 4.905 * (p.life - 2 * bounce)
        const g = f * (1 - bounce / p.life)
        streak(x, y, z, p.dx * 0.071, vy * 0.071, p.dz * 0.071, p.width, 4.8 * g, g, 0.082 * g)
        glint(p, x, base, z, g)
        if (p.heat > 0.58) splatter(p, bounce, f, glow, streak)
        if (bounce < 0.095) {
          const flash = f * (1 - bounce / 0.095)
          glow(p.x, p.y, p.z, 0.65, 2.81 * flash, 0.77 * flash, 0.076 * flash)
        }
      }
    }
  }
}
