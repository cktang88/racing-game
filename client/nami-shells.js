import { tau } from './nami-batch.js'

// Burst time, longitudinal/lateral offsets, altitude, reach, emission RGB.
// Stagger the high shells on the bridge and use a lower sequence between
// gantries in the port. The two schedules share their four audible strikes.
const bridge = [
  [0.43, 0, 44, 15, 17, 1, 0.38, 0.09, 'willow'],
  [0.86, 36, -56, 23, 19, 1, 0.055, 0.19, 'peony'],
  [1.48, 70, 30, 24, 17, 0.15, 0.55, 1, 'ring'],
  [2.12, 82, -18, 19, 15, 1, 0.43, 0.12, 'palm']
]
const quay = [
  [0.43, 0, 72, 15, 16, 1, 0.07, 0.2, 'ring'],
  [0.86, 21, -17, 13.5, 10, 1, 0.48, 0.13, 'willow'],
  // Open between the piers below the lap panel, above the waterline.
  [1.48, 60, 93, 9.35, 13.5, 0.15, 0.48, 1, 'peony'],
  [2.12, 76, 55, 11.8, 11, 1, 0.28, 0.075, 'palm']
]

// Each compact prefix contains the whole pattern. Rotate the shell only
// at staging time so a camera change never reorients a burst in midair.
function charge(shape, heading, stars) {
  const u = Math.cos(heading), v = Math.sin(heading)
  return stars.map((s, i) => {
    let { x, y, z, life } = s
    let speed = s.v
    const heart = i % 4 === 0
    if (shape === 'ring') {
      const a = i * 2.4
      x = Math.cos(a)
      y = Math.sin(a)
      z = y * 0.23 + s.z * 0.12
      speed = (heart ? 0.46 : 0.81) + 0.17 * s.v
    } else if (shape === 'palm') {
      // Eight loose branches and a smaller spray above the crown.
      const a = ((i % 8) * tau) / 8 + 0.21 * s.x
      x = Math.cos(a)
      z = Math.sin(a)
      y = 0.24 + 0.36 * s.y + (i % 3 === 1 ? 0.41 : 0)
    } else if (shape === 'peony') {
      speed *= heart ? 0.57 : 1.06
    } else {
      y = 0.72 * y + 0.29
      life = 1.46 + 0.62 * (life - 0.9) / 1.12
    }
    return {
      x: (x * u - z * v) * speed,
      y: y * speed,
      z: (x * v + z * u) * speed,
      life,
      flash: heart && (shape === 'ring' || shape === 'peony'),
      phase: s.phase
    }
  })
}

export function harbourShells(track, station, side, stars) {
  const first = station === 166
  const observer = track.sample(station - 70)
  const schedule = first ? bridge : quay
  return schedule.map(([time, ds, lateral, height, radius, r, g, b, shape]) => {
    const p = track.sample(station + ds, side * lateral)
    const flight = Math.min(time, 0.61)
    // Cross the bridge stays instead of tracing the same diagonal.
    const cross = (first ? -21 : 14) * Math.sign(side * lateral)
    const y = p.y + height
    const heading = Math.atan2(p.x - observer.x, observer.z - p.z)
    return {
      x: p.x, y, z: p.z, flight, time, radius, r, g, b,
      vx: cross * Math.cos(p.heading),
      vy: Math.min(y - 2.4, height + 5) / flight - 4.9 * flight,
      vz: cross * Math.sin(p.heading),
      tail: shape === 'willow' ? 0.49 : shape === 'palm' ? 0.36 : 0.25,
      drag: shape === 'willow' ? 1.28 : 1.65,
      charge: charge(shape, heading, stars)
    }
  })
}
