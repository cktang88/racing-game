import { frame, seeded } from './nami-batch.js'
import { cues, hibanaSpacing } from './course-cues.js'

const { sin, cos, min, max } = Math

// One cradle cantilevered just outside each fourth pair of suspenders.
// Match the hanging rods in nami-span and keep every ray on the sea side.
function cradles(track, visit) {
  let row = 0
  for (const [index, [kind, , bank, , , data]] of cues.nami.entries()) {
    if (kind !== 'salute') continue
    for (const [i, beat] of data.beats.entries()) {
      const s = bank + i * hibanaSpacing
      for (const side of [-1, 1]) {
        const p = track.sample(s, side * 13.97)
        const rear = side === (row % 2 ? -1 : 1)
        visit(p, side, beat + (rear ? 0.063 : 0), row, index, bank)
      }
      row++
    }
  }
}

export function saluteBrackets(b, track) {
  cradles(track, (p, side) => {
    const f = frame([p.x, p.y, p.z], p.heading)
    b.box(f(-side * 0.63, 0.47, 0), 2.41, 0.25, 1.16, 0x394356, p.heading)
    b.beam(f(-side * 1.74, -0.72, 0), f(side * 0.35, 0.41, 0), 0.19, 0x84745d)
    b.box(f(0, 0.82, 0), 1.09, 0.5, 0.94, 0x263347, p.heading)
    b.box(f(0, 1.07, 0), 1.15, 0.096, 1.04, 0xd3a566, p.heading)
    for (let k = 0; k < 3; k++) b.drum(f(side * (k - 1) * 0.35, 1.1, 0), 0.15, 0.16, 0.14, 0x131a25, 6)
  })
}

// The same seed and trajectories for each detail tier. Alternate
// comets are thin secondary strands, removable at lower resolution.
export function bridgeSalute(track, glow, streak, spill) {
  const random = seeded(17411)
  const racks = []
  cradles(track, (p, side, start, row, index, bank) => {
    const c = cos(p.heading), s = sin(p.heading)
    // Silver crowns lift above low copper fans, then open together
    // at the far tower. Reverse the firing order across alternate rows.
    const crown = row % 2 === 1
    const width = crown ? 0.64 : 0.96 + row * 0.045
    const rise = crown ? 1.17 : 0.94 + row * 0.019
    const comets = Array.from({ length: 9 }, (_, i) => {
      const u = (i + 0.31 * (random() - 0.5)) / 8
      const across = side * (2.7 + 16.9 * u * width)
      const forward = (random() - 0.5) * 6.2
      return {
        vx: c * across + s * forward,
        vy: rise * (19.6 + random() * 1.65 - 7.4 * u * u),
        vz: s * across - c * forward,
        lag: Math.max(0, (crown ? 1 - u : u) * 0.15 + random() * 0.018),
        phase: random() * 6.28
      }
    })
    racks.push({ x: p.x, y: p.y + 1.26, z: p.z, start, comets, crown, index, bank })
  })
  return (age, lite, station, ages) => {
    for (const { x, y, z, start, comets, crown, index, bank } of racks) {
      if (!ages && station !== bank) continue
      const elapsed = (ages ? ages[index] : age) - start
      if (elapsed < 0 || elapsed > 1.88) continue
      const green = crown ? 1.31 : 0.9, blue = crown ? 3.17 : 0.79
      if (elapsed < 0.75) {
        const flash = Math.exp(-elapsed * 6)
        glow(x, y, z, 2.3, 6 * flash, 3.2 * flash, 0.93 * flash)
        glow(x, y, z, 9.3, 1.75 * flash, 0.55 * flash, 0.14 * flash)
        const f = min(1, elapsed * 8, (0.75 - elapsed) * 3)
        spill(x, y + 5 * f, z, 1, 0.44 * green, 0.17 * blue, 10, 3.7 * f)
      }
      for (let i = 0; i < comets.length; i += lite ? 2 : 1) {
        const { vx, vy, vz, lag, phase } = comets[i]
        const t = elapsed - lag
        if (t <= 0 || t >= 1.7) continue
        const power = min(1, (1.7 - t) * 1.83) * (i % 2 ? 0.55 : 1)
        const f = power * (0.91 + 0.18 * cos(phase + t * 41))
        // Drag brakes the leading sparks. Sample the same trajectory
        // back towards the shoe to taper the trail to a warm copper tail.
        let u = t / (1 + 0.47 * t)
        let X = x + vx * u, Y = y + vy * u - 3.96 * t * t, Z = z + vz * u
        glow(X, Y, Z, 0.7, 6.3 * f, 4.12 * f * green, 1.79 * f * blue)
        glow(X, Y, Z, 3.2, 0.82 * f, 0.41 * f * green, 0.19 * f * blue)
        for (let j = 1; j <= 3; j++) {
          const a = max(0, t - j * 0.28)
          u = a / (1 + 0.47 * a)
          const A = x + vx * u, B = y + vy * u - 3.96 * a * a, C = z + vz * u
          const k = power / j
          streak(
            (X + A) / 2, (Y + B) / 2, (Z + C) / 2,
            (X - A) * 1.92, (Y - B) * 1.92, (Z - C) * 1.92, 0.41 - 0.061 * j,
            3.82 * k, (2.02 - j * 0.45) * k * green, 0.53 * k * blue / j
          )
          if (!lite && j < 3) glow(A, B, C, 3.7 + t * j, 0.17 * k, 0.068 * k, 0.031 * k * blue)
          if (!a) break
          X = A
          Y = B
          Z = C
        }
        // Each fleck leaves its parent comet once, then cools and falls
        // independently instead of sliding up the luminous arc with it.
        for (let j = 0; j < 10; j += lite ? 2 : 1) {
          const release = j * 0.134 + phase * 0.018
          const fall = t - release
          if (fall < 0 || fall > 0.7) continue
          const a = release / (1 + 0.47 * release)
          const k = power * (1 - fall / 0.7)
          const angle = phase + j * 7.7
          X = x + vx * a + fall * (vx * 0.14 + 2.31 * sin(angle))
          Y = y + vy * a - 3.96 * release * release + fall * (1.1 + 1.8 * sin(angle * 2) - 4.9 * fall)
          Z = z + vz * a + fall * 1.62 * cos(angle)
          glow(X, Y, Z, 0.46, 3.45 * k, 1.48 * k, 0.27 * blue * k)
        }
      }
    }
  }
}
