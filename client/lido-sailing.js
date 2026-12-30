import { tau } from './lido-batch.js'
import { swellProfile } from './ocean.js'

const { cos, sin, abs, floor, PI, sign } = Math

// Fleets share a turn rate and a mark. A bow never catches the next
// transom. The courses clear the arch, shoals and moored yachts even
// when a driver stops for a whole regatta. Positions are in world metres.
const courses = [
  // mark X, Z, radius, radians/second, [phase, scale] per boat
  [-119, -145, 78, 0.046, [[0.432, 1.31], [-0.336, 1.08], [-1.222, 1.17]]],
  [200, -344, 69, -0.053, [[1.923, 1.22]]],
  [467, -306, 81, 0.047, [[0.958, 1.23], [0.385, 1.39]]],
  [577, 41, 56, -0.061, [[4.575, 1.32], [5.511, 1.05]]],
  [455, 309, 68, 0.055, [[2.764, 1.3], [1.756, 1.41]]],
  [260, 283, 86, 0.044, [[2.162, 1.26], [1.205, 1.19]]],
  [29, 309, 41, 0.077, [[1.733, 1.16]]],
  [-80, 428, 72, 0.049, [[2.775, 1.41]]],
  [-364, 402, 79, -0.047, [[7.009, 1.55]]],
  [-409, -156, 86, -0.045, [[4.412, 1.48]]]
]

export function* sailingSteps(wind) {
  const sea = yield* swellProfile(wind)
  const bearing = Math.atan2(wind[1], wind[0])
  const boats = []
  for (const [x, z, radius, turn, fleet] of courses) {
    yield
    // The current and the bank bend a long swell. Cache just its
    // coordinates at roughly 2 m intervals, never its animated height.
    const n = 256
    const points = new Float32Array((n + 1) * 2)
    for (let k = 0; k <= n; k++) {
      const angle = (k * tau) / n
      points.set(sea.phase(x + radius * cos(angle), z + radius * sin(angle)), k * 2)
    }
    function wave(angle, t) {
      const p = (angle * n) / tau
      const a = floor(p),
        k = 2 * (a & (n - 1)),
        w = p - a
      const u = points[k] + (points[k + 2] - points[k]) * w
      const v = points[k + 1] + (points[k + 3] - points[k + 1]) * w
      return sea.height(u, v, t) - 0.5
    }
    const quarter = sign(turn) * PI * 0.5
    for (const [start, scale] of fleet) {
      // Use the scene clock directly, including on a backwards replay
      // seek. The rate falls as the bow comes round into the wind.
      const station = t => {
        const phase = start + t * turn
        return phase + 0.21 * sin(phase + quarter - bearing)
      }
      const boat = {
        scale,
        radius,
        turn,
        station,
        pose(t) {
          const angle = station(t)
          const heading = angle + quarter
          const crosswind = sin(bearing - heading)
          const lever = (6.4 * scale * sign(turn)) / radius
          const bow = wave(angle + lever, t)
          const mid = wave(angle, t)
          const stern = wave(angle - lever, t)
          boat.x = x + radius * cos(angle)
          boat.z = z + radius * sin(angle)
          boat.heading = heading
          boat.crosswind = crosswind
          boat.speed = abs(turn) * radius * (1 + 0.21 * cos(start + t * turn + quarter - bearing))
          // The sea shader gives the leading swell a 0.62 m range.
          // A long keel smooths heave, while the ends follow its slope.
          boat.heave = 0.62 * (0.25 * bow + 0.5 * mid + 0.25 * stern)
          boat.pitch = Math.atan((0.62 * (bow - stern)) / (12.8 * scale))
          boat.heel = crosswind * (0.17 + 0.07 * mid + 0.04 * stern)
        }
      }
      boats.push(boat)
    }
  }
  return boats
}
